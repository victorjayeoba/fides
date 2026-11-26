// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IFides} from "./IFides.sol";

/// @title Fides: seller trust bonds that pay buyers back
/// @notice Sellers bond QUSDC. Each order locks part of the bond equal to its price until it is delivered
///         (buyer's code scanned, or the buyer taps "received"). If it isn't delivered by the deadline, the
///         buyer claims the price back from the bond. No owner, no admin, no upgrades.
/// @dev Checks, then effects, then token transfers; every write is nonReentrant. IDs start at 1.
contract Fides is IFides, ReentrancyGuard {
    using SafeERC20 for IERC20;

    error FeeTooHigh();

    /// @notice 0.10 QUSDC. Below 100 units the 1 % fee rounds to 0, which would make "delivered" records free to farm.
    uint96 public constant MIN_PRICE = 100_000;
    uint32 public constant MIN_WINDOW = 5 minutes;
    uint32 public constant MAX_WINDOW = 60 days;
    uint16 public constant MAX_FEE_BPS = 200;
    uint256 private constant MAX_TITLE = 80;
    uint256 private constant MAX_MEDIA = 200;
    uint256 private constant MAX_PROFILE = 500;

    IERC20 public immutable qusdc;
    address public immutable treasury;
    uint16 public immutable feeBps;

    uint256 public override listingCount;
    uint256 public override orderCount;

    mapping(address => Seller) private _sellers;
    mapping(address => string) private _profiles;
    mapping(uint256 => Listing) private _listings;
    mapping(uint256 => Order) private _orders;
    mapping(address => uint256[]) private _listingsOf;
    mapping(address => uint256[]) private _sellerOrders;
    mapping(address => uint256[]) private _buyerOrders;
    /// @dev A code hash can back only one order, ever: otherwise a code revealed for one order would also
    ///      deliver another order that reused it (a retried checkout, a sped-up transaction).
    mapping(bytes32 => bool) private _codeUsed;

    constructor(IERC20 qusdc_, address treasury_, uint16 feeBps_) {
        if (feeBps_ > MAX_FEE_BPS) revert FeeTooHigh();
        qusdc = qusdc_;
        treasury = treasury_;
        feeBps = feeBps_;
    }

    // ───────────────────────────── bond ─────────────────────────────

    function deposit(uint128 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        Seller storage s = _sellers[msg.sender];
        if (s.since == 0) s.since = uint64(block.timestamp);
        s.bond += amount;
        emit BondDeposited(msg.sender, amount, s.bond);
        qusdc.safeTransferFrom(msg.sender, address(this), amount);
    }

    function withdraw(uint128 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        Seller storage s = _sellers[msg.sender];
        uint256 free = s.bond - s.locked;
        if (amount > free) revert ExceedsFree(free);
        s.bond -= amount;
        emit BondWithdrawn(msg.sender, amount, s.bond);
        qusdc.safeTransfer(msg.sender, amount);
    }

    function setProfile(string calldata profile) external nonReentrant {
        if (bytes(profile).length > MAX_PROFILE) revert TextTooLong();
        _profiles[msg.sender] = profile;
        emit ProfileSet(msg.sender, profile);
    }

    // ─────────────────────────── listings ───────────────────────────

    function createListing(
        uint96 price,
        uint32 deliveryWindow,
        string calldata title,
        string calldata media
    ) external nonReentrant returns (uint256 listingId) {
        _checkTerms(price, deliveryWindow);
        uint256 titleLen = bytes(title).length;
        if (titleLen == 0 || titleLen > MAX_TITLE || bytes(media).length > MAX_MEDIA) revert TextTooLong();

        listingId = ++listingCount;
        _listings[listingId] = Listing(msg.sender, price, deliveryWindow, true, title, media);
        _listingsOf[msg.sender].push(listingId);
        emit ListingCreated(listingId, msg.sender, price, deliveryWindow, title, media);
    }

    /// @notice The title and media stay fixed, so a pay link never changes what it sells.
    function updateListing(uint256 listingId, uint96 price, uint32 deliveryWindow, bool active) external nonReentrant {
        Listing storage l = _listings[listingId];
        if (l.seller == address(0)) revert UnknownListing();
        if (l.seller != msg.sender) revert NotSeller();
        _checkTerms(price, deliveryWindow);
        l.price = price;
        l.deliveryWindow = deliveryWindow;
        l.active = active;
        emit ListingUpdated(listingId, price, deliveryWindow, active);
    }

    // ──────────────────────────── orders ────────────────────────────

    /// @param price and deliveryWindow must equal the listing's current terms (guards against a seller
    ///        changing them while the buyer's transaction is pending).
    function placeOrder(
        uint256 listingId,
        uint96 price,
        uint32 deliveryWindow,
        bytes32 salt,
        bytes32 codeHash
    ) external nonReentrant returns (uint256 orderId) {
        Listing storage l = _listings[listingId];
        address seller = l.seller;
        if (seller == address(0)) revert UnknownListing();
        if (!l.active) revert ListingInactive();
        if (price != l.price || deliveryWindow != l.deliveryWindow) revert TermsChanged();
        if (msg.sender == seller) revert OwnListing();
        if (codeHash == bytes32(0)) revert BadCodeHash();
        if (_codeUsed[codeHash]) revert CodeUsed();
        Seller storage s = _sellers[seller];
        uint256 free = s.bond - s.locked;
        if (free < price) revert NotCovered(free, price);

        _codeUsed[codeHash] = true;

        s.locked += price;
        s.volume += price;
        s.open++;

        orderId = ++orderCount;
        uint64 deadline = uint64(block.timestamp) + deliveryWindow;
        // ponytail: uint32 listing IDs and block numbers, ~4e9 of each before they wrap
        _orders[orderId] = Order({
            buyer: msg.sender,
            amount: price,
            seller: seller,
            listingId: uint32(listingId),
            placedAt: uint64(block.timestamp),
            deadline: deadline,
            status: Status.Open,
            placedBlock: uint32(block.number),
            closedBlock: 0,
            salt: salt,
            codeHash: codeHash
        });
        _sellerOrders[seller].push(orderId);
        _buyerOrders[msg.sender].push(orderId);

        uint256 fee = (uint256(price) * feeBps) / 10_000;
        emit OrderPlaced(orderId, listingId, msg.sender, seller, price, fee, deadline);

        qusdc.safeTransferFrom(msg.sender, seller, price - fee);
        if (fee > 0) qusdc.safeTransferFrom(msg.sender, treasury, fee);
    }

    /// @notice Anyone holding the buyer's code may submit it (seller, rider, or the relayer).
    ///         Still works after the deadline, until the buyer claims.
    function confirmDelivery(uint256 orderId, bytes10 code) external nonReentrant {
        Order storage o = _order(orderId);
        if (o.status != Status.Open) revert NotOpen();
        if (keccak256(abi.encodePacked(code)) != o.codeHash) revert WrongCode();
        _deliver(orderId, o);
    }

    function confirmReceived(uint256 orderId) external nonReentrant {
        Order storage o = _order(orderId);
        if (o.buyer != msg.sender) revert NotBuyer();
        if (o.status != Status.Open) revert NotOpen();
        _deliver(orderId, o);
    }

    function claim(uint256 orderId) external nonReentrant {
        Order storage o = _order(orderId);
        if (o.buyer != msg.sender) revert NotBuyer();
        if (o.status != Status.Open) revert NotOpen();
        if (block.timestamp <= o.deadline) revert TooEarly(o.deadline);
        Seller storage s = _payBack(o, Status.Claimed);
        s.claimed++;
        emit OrderClaimed(orderId, o.seller, o.buyer, o.amount);
        qusdc.safeTransfer(o.buyer, o.amount);
    }

    function refund(uint256 orderId) external nonReentrant {
        Order storage o = _order(orderId);
        if (o.seller != msg.sender) revert NotSeller();
        if (o.status != Status.Open) revert NotOpen();
        Seller storage s = _payBack(o, Status.Refunded);
        s.refunded++;
        emit OrderRefunded(orderId, o.seller, o.buyer, o.amount);
        qusdc.safeTransfer(o.buyer, o.amount);
    }

    // ───────────────────────────── views ────────────────────────────

    function getSeller(address seller) external view returns (Seller memory s, uint256 free, string memory profile) {
        s = _sellers[seller];
        free = s.bond - s.locked;
        profile = _profiles[seller];
    }

    /// @notice An unknown ID returns an empty listing (seller = 0).
    function getListing(uint256 listingId) external view returns (Listing memory) {
        return _listings[listingId];
    }

    /// @notice Oldest first.
    function listingsOf(address seller) external view returns (uint256[] memory) {
        return _listingsOf[seller];
    }

    /// @notice Unknown IDs come back as empty orders (status None).
    function getOrders(uint256[] calldata ids) external view returns (Order[] memory orders) {
        orders = new Order[](ids.length);
        for (uint256 i; i < ids.length; ++i) orders[i] = _orders[ids[i]];
    }

    /// @notice Newest first: offset 0 is the latest order.
    function ordersOfSeller(
        address seller,
        uint256 offset,
        uint256 limit
    ) external view returns (uint256[] memory ids, uint256 total) {
        return _page(_sellerOrders[seller], offset, limit);
    }

    /// @notice Newest first: offset 0 is the latest order.
    function ordersOfBuyer(
        address buyer,
        uint256 offset,
        uint256 limit
    ) external view returns (uint256[] memory ids, uint256 total) {
        return _page(_buyerOrders[buyer], offset, limit);
    }

    // ─────────────────────────── internals ──────────────────────────

    function _checkTerms(uint96 price, uint32 deliveryWindow) private pure {
        if (price < MIN_PRICE) revert BadPrice();
        if (deliveryWindow < MIN_WINDOW || deliveryWindow > MAX_WINDOW) revert BadWindow();
    }

    function _order(uint256 orderId) private view returns (Order storage o) {
        o = _orders[orderId];
        if (o.status == Status.None) revert UnknownOrder();
    }

    function _deliver(uint256 orderId, Order storage o) private {
        o.status = Status.Delivered;
        o.closedBlock = uint32(block.number);
        Seller storage s = _sellers[o.seller];
        s.locked -= o.amount;
        s.open--;
        s.delivered++;
        emit OrderDelivered(orderId, o.seller, msg.sender);
    }

    /// @dev Shared effects of claim and refund: the order amount leaves the bond for the buyer.
    function _payBack(Order storage o, Status status) private returns (Seller storage s) {
        o.status = status;
        o.closedBlock = uint32(block.number);
        s = _sellers[o.seller];
        s.bond -= o.amount;
        s.locked -= o.amount;
        s.open--;
    }

    function _page(
        uint256[] storage all,
        uint256 offset,
        uint256 limit
    ) private view returns (uint256[] memory ids, uint256 total) {
        total = all.length;
        uint256 n = offset >= total ? 0 : total - offset;
        if (n > limit) n = limit;
        ids = new uint256[](n);
        for (uint256 i; i < n; ++i) ids[i] = all[total - 1 - offset - i];
    }
}
