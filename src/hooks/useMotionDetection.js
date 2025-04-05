import { useEffect, useState } from "react";

export function useMotionDetection(sensitivity = 0.3, cooldownMs = 1500) {
  const [isMoving, setIsMoving] = useState(false);

  useEffect(() => {
    let timeout;

    const handleMotion = (event) => {
      const acc = event.accelerationIncludingGravity;
      if (!acc) return;

      const totalAcc = Math.sqrt(
        Math.pow(acc.x || 0, 2) +
        Math.pow(acc.y || 0, 2) +
        Math.pow(acc.z || 0, 2)
      );

      if (totalAcc > sensitivity) {
        setIsMoving(true);
        clearTimeout(timeout);
        timeout = setTimeout(() => setIsMoving(false), cooldownMs);
      }
    };

    if (typeof DeviceMotionEvent?.requestPermission === "function") {
      DeviceMotionEvent.requestPermission().then((res) => {
        if (res === "granted") {
          window.addEventListener("devicemotion", handleMotion);
        }
      });
    } else {
      window.addEventListener("devicemotion", handleMotion);
    }

    return () => {
      window.removeEventListener("devicemotion", handleMotion);
      clearTimeout(timeout);
    };
  }, [sensitivity, cooldownMs]);

  return isMoving;
}
