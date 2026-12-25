import React from "react";
import { createRoot } from "react-dom/client";
import { ShimmerButton } from "./shimmer-button";
const target = document.getElementById("add-button-root");
if (target) createRoot(target).render(<ShimmerButton type="submit" className="wide magic-add" background="#246e60" borderRadius="10px" shimmerColor="#a9ead4">Add to fridge</ShimmerButton>);

const guest = document.getElementById("guest-action");
if (guest) {
  createRoot(guest).render(
    <ShimmerButton id="guest-start" type="button" className="wide"
      background="#185e54" shimmerColor="#ffe28b" shimmerSize="2px" borderRadius="16px">
      Start without an account
    </ShimmerButton>
  );
}
