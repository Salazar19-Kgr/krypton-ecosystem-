export default function AquaticBackground() {
  return (
    <div aria-hidden className="ks-back" style={{ position: "fixed", inset: 0, background: "#000", zIndex: -1, pointerEvents: "none" }}>
      {/* Gotas de luz: solo se ven en la apariencia Sistema */}
      <div className="ks-water">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
