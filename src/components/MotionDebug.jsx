import { useEffect, useState } from "react";

export default function MotionDebug({ threshold = 0.1 }) {
  const [acc, setAcc] = useState({ x: 0, y: 0, z: 0 });
  const [isMoving, setIsMoving] = useState(false);

  useEffect(() => {
    const handleMotion = (event) => {
      const a = event.accelerationIncludingGravity;
      if (!a) return;

      setAcc({ x: a.x || 0, y: a.y || 0, z: a.z || 0 });

      const movement =
        Math.abs(a.x || 0) > threshold ||
        Math.abs(a.y || 0) > threshold ||
        Math.abs(a.z || 0) > threshold;

      setIsMoving(movement);
    };

    window.addEventListener("devicemotion", handleMotion);
    return () => {
      window.removeEventListener("devicemotion", handleMotion);
    };
  }, [threshold]);

  return (
    <div
      className={`fixed bottom-4 left-4 z-50 p-3 rounded-lg shadow-lg text-sm font-mono bg-white border ${
        isMoving ? "border-green-500" : "border-gray-300"
      }`}
    >
      <div className="mb-1 font-bold text-gray-600">
        Motion Debug {isMoving ? "🚴" : "⏸️"}
      </div>
      <div className="text-gray-800">
        x: <span className="font-semibold">{acc.x.toFixed(3)}</span>
      </div>
      <div className="text-gray-800">
        y: <span className="font-semibold">{acc.y.toFixed(3)}</span>
      </div>
      <div className="text-gray-800">
        z: <span className="font-semibold">{acc.z.toFixed(3)}</span>
      </div>
    </div>
  );
}
