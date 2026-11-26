// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Fides: seller trust bonds that pay buyers back
/// @notice Sellers lock QUSDC as a bond. Buyers pay sellers directly, and part of the bond equal to each
///         order is locked until delivery. Delivery is proven by the buyer's secret code. With no delivery
///         by the deadline, the buyer claims the order amount from the bond.
/// @dev Frozen interface (BUILD-PLAN §5.2). Change it only through the lead.
interface IFides {
    enum Status {
        None,
        Open,
        Delivered,
        Claimed,
        Refunded
    }

    /// One seller's bond and record. Amounts are QUSDC with 6 decimals.
    struct Seller {
        uint128 bond; // QUSDC held for this seller
        uint128 locked; // part of `bond` covering open orders; always <= bond
        uint128 volume; // lifetime value of orders placed with this seller
        uint64 since; // first deposit (unix seconds), 0 = never bonded
        uint32 open;
        uint32 delivered;
        uint32 claimed;
        uint32 refunded;
    }

    struct Listing {
        address seller;
        uint96 price; // QUSDC, 6 dp
        uint32 deliveryWindow; // seconds the seller has to deliver after payment
        bool active;
        string title; // 1..80 bytes
        string media; // optional image URL, 0..200 bytes
    }

    struct Order {
        address buyer;
        uint96 amount; // what the buyer paid and is covered for
        address seller;
        uint32 listingId;
        uint64 placedAt;
        uint64 deadline; // placedAt + deliveryWindow
        Status status;
        uint32 placedBlock; // lets the app fetch tx hashes with one tight getLogs
        uint32 closedBlock; // 0 while open
        bytes32 salt; // public; the buyer signs it to re-derive the code
        bytes32 codeHash; // keccak256(abi.encodePacked(bytes10 code))
    }

    event BondDeposited(address indexed seller, uint256 amount, uint256 bond);
    event BondWithdrawn(address indexed seller, uint256 amount, uint256 bond);
    event ProfileSet(address indexed seller, string profile);
    event ListingCreated(
        uint256 indexed listingId,
        address indexed seller,
        uint256 price,
        uint256 deliveryWindow,
        string title,
        string media
    );
    event ListingUpdated(uint256 indexed listingId, uint256 price, uint256 deliveryWindow, bool active);
    event OrderPlaced(
        uint256 indexed orderId,
        uint256 indexed listingId,
        address indexed buyer,
        address seller,
        uint256 amount,
        uint256 fee,
        uint256 deadline
    );
    event OrderDelivered(uint256 indexed orderId, address indexed seller, address by);
    event OrderClaimed(uint256 indexed orderId, address indexed seller, address indexed buyer, uint256 amount);
    event OrderRefunded(uint256 indexed orderId, address indexed seller, address indexed buyer, uint256 amount);

    error ZeroAmount();
    error ExceedsFree(uint256 free);
    error BadPrice();
    error BadWindow();
    error TextTooLong();
    error UnknownListing();
    error UnknownOrder();
    error NotSeller();
    error NotBuyer();
    error ListingInactive();
    error TermsChanged();
    error OwnListing();
    error NotCovered(uint256 free, uint256 needed);
    error BadCodeHash();
    error NotOpen();
    error WrongCode();
    error TooEarly(uint256 deadline);
    error CodeUsed();

    // bond
    function deposit(uint128 amount) external;
    function withdraw(uint128 amount) external;
    function setProfile(string calldata profile) external; // JSON, <= 500 bytes

    // listings
    function createListing(
        uint96 price,
        uint32 deliveryWindow,
        string calldata title,
        string calldata media
    ) external returns (uint256 listingId);
    function updateListing(uint256 listingId, uint96 price, uint32 deliveryWindow, bool active) external;

    // orders
    function placeOrder(
        uint256 listingId,
        uint96 price,
        uint32 deliveryWindow,
        bytes32 salt,
        bytes32 codeHash
    ) external returns (uint256 orderId);
    function confirmDelivery(uint256 orderId, bytes10 code) external; // anyone holding the code
    function confirmReceived(uint256 orderId) external; // buyer
    function claim(uint256 orderId) external; // buyer, after deadline
    function refund(uint256 orderId) external; // seller

    // reads (Multicall3 isn't deployed on QIE, so batch views live here)
    function getSeller(address seller) external view returns (Seller memory s, uint256 free, string memory profile);
    function getListing(uint256 listingId) external view returns (Listing memory);
    function listingsOf(address seller) external view returns (uint256[] memory);
    function getOrders(uint256[] calldata ids) external view returns (Order[] memory);
    function ordersOfSeller(
        address seller,
        uint256 offset,
        uint256 limit
    ) external view returns (uint256[] memory ids, uint256 total);
    function ordersOfBuyer(
        address buyer,
        uint256 offset,
        uint256 limit
    ) external view returns (uint256[] memory ids, uint256 total);
    function listingCount() external view returns (uint256);
    function orderCount() external view returns (uint256);
}
