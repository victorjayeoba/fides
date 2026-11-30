// Voiceover script, one line per scene (notes/VIDEO-PLAN.md, "Voiceover" column). voice.ts renders each line.

export const VOICE = {
  id: process.env.DEMO_VOICE_ID ?? "5fb68a42-0ed7-46fa-8a8f-ad4b332fbf6f", // Cartesia "Edward - Persuasive Promoter" ("Mark - Promotion Lead" 5619d38c-… now 404s)
  model: "sonic-3",
};

export const SCENES = [
  { id: "01", text: "You find it on Instagram. You pay. And then... nothing." },
  { id: "02", text: "Fides puts money behind every seller's name." },
  {
    id: "03",
    text: "A seller locks a QUSDC bond on QIE. It's real money, held by a contract nobody controls. Not us, not anyone. Then they list what they sell.",
  },
  {
    id: "04",
    text: "Buyers see the bond and the seller's record before they pay. Every open order is always covered by the bond.",
  },
  {
    id: "05",
    text: "Ada pays the seller directly, so he gets paid instantly. The same moment, part of his bond is locked, just for her order. Her wallet signs a free message, that becomes a secret delivery code.",
  },
  {
    id: "06",
    text: "When the rider arrives, Ada checks her item and shows the code. The rider just scans it. No wallet, no app. Fides pays the gas. Delivered.",
  },
  {
    id: "07",
    text: "And if it never arrives? When the deadline passes, the buyer claims the money back from the bond. Automatically. No arguing, no customer service.",
  },
  {
    id: "08",
    text: "It's live on QIE mainnet. The contract is verified, has no admin keys, and is tested with a four-hundred-step invariant: open orders can never exceed the bond. Any app can check a seller through our open trust API.",
  },
  {
    id: "09",
    text: "Built on QIE: QUSDC, QIE Wallet, QIE ID, QIEDEX and the QIE Oracle. Fides. Trust you can check.",
  },
] as const;

export type SceneId = (typeof SCENES)[number]["id"];
