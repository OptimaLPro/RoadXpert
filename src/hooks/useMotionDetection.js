import { useEffect, useState } from "react";

export function useMotionDetection() {
  const [isMoving, setIsMoving] = useState(false);

  useEffect(() => {
    const init = async () => {
      const supportsMotion = await hasMotionSupport();

      if (supportsMotion) {
        console.log("✅ DeviceMotion supported. Listening for motion...");

        const handleMotion = (event) => {
          const acc = event.accelerationIncludingGravity;
          console.log("📦 Motion data:", acc);

          if (acc && (Math.abs(acc.x) > 1 || Math.abs(acc.y) > 1 || Math.abs(acc.z) > 1)) {
            console.log("🎯 Significant motion detected via DeviceMotion!");
            setIsMoving(true);
          } else {
            setIsMoving(false);
          }
        };

        window.addEventListener("devicemotion", handleMotion);

        return () => {
          console.log("🛑 Removing DeviceMotion listener");
          window.removeEventListener("devicemotion", handleMotion);
        };
      } else {
        console.log("⚠️ DeviceMotion not supported or permission denied. Using GPS fallback.");

        const geoWatchId = navigator.geolocation.watchPosition(
          (position) => {
            const speed = position.coords.speed;
            console.log("📍 GPS position:", position);
            console.log("🚴 Speed:", speed);

            if (speed && speed > 1.4) {
              console.log("🎯 Detected movement via GPS!");
              setIsMoving(true);
            } else {
              setIsMoving(false);
            }
          },
          (err) => {
            console.error("❌ GPS error:", err);
          },
          { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 }
        );

        return () => {
          console.log("🛑 Clearing GPS watcher");
          navigator.geolocation.clearWatch(geoWatchId);
        };
      }
    };

    init();
  }, []);

  return isMoving;
}

async function hasMotionSupport() {
  if (
    typeof DeviceMotionEvent !== "undefined" &&
    typeof DeviceMotionEvent.requestPermission === "function"
  ) {
    try {
      const res = await DeviceMotionEvent.requestPermission();
      console.log("🔐 DeviceMotion permission response:", res);
      return res === "granted";
    } catch (err) {
      console.warn("❌ DeviceMotion permission error:", err);
      return false;
    }
  }

  const support = "DeviceMotionEvent" in window;
  console.log("🔍 DeviceMotionEvent available:", support);
  return support;
}
