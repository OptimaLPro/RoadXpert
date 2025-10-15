import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";

const LocationContext = createContext();

export const useLocation = () => {
  const context = useContext(LocationContext);
  if (!context)
    throw new Error("useLocation must be used within a LocationProvider");
  return context;
};

export const LocationProvider = ({ children }) => {
  // Core state - simplified to single toggle
  const [isMovementTrackingEnabled, setIsMovementTrackingEnabled] =
    useState(false); // Default to true
  const [currentSpeed, setCurrentSpeed] = useState(0); // km/h
  const [isUserOnMove, setIsUserOnMove] = useState(false);
  const [locationError, setLocationError] = useState(null);
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [isIncognitoMode, setIsIncognitoMode] = useState(false);
  // Refs (crucial: these let us expose stable getters without forcing re-renders)
  const isUserOnMoveRef = useRef(false);
  const isMovementTrackingEnabledRef = useRef(false);
  useEffect(() => {
    isUserOnMoveRef.current = isUserOnMove;
  }, [isUserOnMove]);
  useEffect(() => {
    isMovementTrackingEnabledRef.current = isMovementTrackingEnabled;
  }, [isMovementTrackingEnabled]);

  // Performance optimization refs
  const watchIdRef = useRef(null);
  const lastUpdateRef = useRef(0);
  const speedHistoryRef = useRef([]);
  const pendingSpeedUpdateRef = useRef(null);
  const isTabActiveRef = useRef(true); // Track tab visibility
  const gpsTimeoutRef = useRef(null); // Track GPS initialization timeout
  const isInitializingGpsRef = useRef(false); // Prevent multiple simultaneous GPS init
  const UPDATE_INTERVAL = 1000; // Faster updates (1 second) for better accuracy
  const SPEED_THRESHOLD = 5; // km/h threshold to consider "moving"
  const SPEED_HISTORY_SIZE = 8; // More readings for better smoothing
  const ACCURACY_THRESHOLD = 100; // Accept readings up to 100m accuracy (more lenient)

  // Add a state to track the last GPS data for retriggering updates
  const lastGpsDataRef = useRef(null);

  // Load saved settings on mount
  useEffect(() => {
    // Only check localStorage if a value exists, otherwise use default (true)
    const savedMovementTracking = localStorage.getItem(
      "movementTrackingEnabled"
    );
    const shouldEnableTracking =
      savedMovementTracking === null ? false : savedMovementTracking === "true";

    setIsMovementTrackingEnabled(shouldEnableTracking);

    // Log GPS availability and potential issues
    if ("geolocation" in navigator) {
      // Detect potential incognito mode or restrictive settings
      const detectIncognito = async () => {
        try {
          const isIncognito = await detectIncognitoMode();
          setIsIncognitoMode(isIncognito);
          if (isIncognito) {
            console.warn(
              "🔒 Incognito/Private browsing detected - location access may be restricted"
            );
          }
        } catch (error) {
          // Incognito detection not available
        }
      };

      detectIncognito();
    } else {
      console.warn("GPS not supported in this browser");
      setLocationError("Geolocation not supported in this browser");
    }
  }, []);

  // Function to detect incognito mode
  const detectIncognitoMode = () => {
    return new Promise((resolve) => {
      // Method 1: Check storage quota (most reliable)
      if ("storage" in navigator && "estimate" in navigator.storage) {
        navigator.storage
          .estimate()
          .then(({ quota }) => {
            // In incognito mode, quota is usually much smaller (like 120MB vs 2GB+)
            const isIncognito = quota < 120000000; // Less than ~120MB suggests incognito
            resolve(isIncognito);
          })
          .catch(() => resolve(false));
      } else {
        // Method 2: Check if certain APIs behave differently
        try {
          const test = window.indexedDB.open("test");
          test.onerror = () => resolve(true); // IndexedDB often fails in incognito
          test.onsuccess = () => resolve(false);
        } catch {
          resolve(false);
        }
      }
    });
  };

  // Calculate smoothed speed from history
  const calculateSmoothedSpeed = useCallback((newSpeed) => {
    speedHistoryRef.current.push(newSpeed);

    // Keep only last N readings
    if (speedHistoryRef.current.length > SPEED_HISTORY_SIZE) {
      speedHistoryRef.current.shift();
    }

    // Calculate average speed (smoothing)
    const avgSpeed =
      speedHistoryRef.current.reduce((sum, speed) => sum + speed, 0) /
      speedHistoryRef.current.length;
    return avgSpeed;
  }, []);

  // Retry function to update speed chip when DOM elements become available
  const updateSpeedChipWithRetry = useCallback((speed, moving) => {
    const speedValueElement = document.getElementById("speed-value");
    const speedIndicatorElement = document.getElementById("speed-indicator");

    if (speedValueElement && speedIndicatorElement) {
      speedValueElement.textContent = `${speed.toFixed(1)} km/h`;

      // Update color and animation based on movement
      const color = moving ? "#4ade80" : "#ef4444";
      const pulseAnimation = moving
        ? "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite"
        : "none";

      speedValueElement.style.color = color;
      speedIndicatorElement.style.backgroundColor = color;
      speedIndicatorElement.style.animation = pulseAnimation;

      // Make sure speed chip is visible
      const speedChip = document.getElementById("speed-chip");
      if (speedChip) {
        speedChip.style.display = "flex";
      }

      // Clear pending update
      if (pendingSpeedUpdateRef.current) {
        clearInterval(pendingSpeedUpdateRef.current);
        pendingSpeedUpdateRef.current = null;
      }

      return true; // Success
    } else {
      return false; // Failed
    }
  }, []);

  // Start retry mechanism for speed chip updates
  const startSpeedChipRetry = useCallback(
    (speed, moving) => {
      // Try immediate update first
      if (updateSpeedChipWithRetry(speed, moving)) {
        return; // Success, no need to retry
      }

      // Clear any existing retry
      if (pendingSpeedUpdateRef.current) {
        clearInterval(pendingSpeedUpdateRef.current);
      }

      // Set up retry mechanism (try every 500ms for up to 10 seconds)
      let attempts = 0;
      const maxAttempts = 20; // 10 seconds

      pendingSpeedUpdateRef.current = setInterval(() => {
        attempts++;

        if (updateSpeedChipWithRetry(speed, moving)) {
          // Success - stop retrying
          clearInterval(pendingSpeedUpdateRef.current);
          pendingSpeedUpdateRef.current = null;
        } else if (attempts >= maxAttempts) {
          // Give up after max attempts

          clearInterval(pendingSpeedUpdateRef.current);
          pendingSpeedUpdateRef.current = null;
        }
      }, 500);
    },
    [updateSpeedChipWithRetry]
  );

  // GPS position handler with accuracy filtering
  const handlePositionUpdate = useCallback(
    (position) => {
      const now = Date.now();

      // Throttle updates to prevent excessive re-renders
      if (now - lastUpdateRef.current < UPDATE_INTERVAL) {
        return;
      }
      lastUpdateRef.current = now;

      const { speed, accuracy, latitude, longitude } = position.coords;

      // Filter out very inaccurate readings, but be more lenient
      if (accuracy > ACCURACY_THRESHOLD) {
        return;
      }

      const speedMs = speed || 0; // meters per second
      const speedKmh = speedMs * 3.6; // convert to km/h

      // Smooth the speed reading
      const smoothedSpeed = calculateSmoothedSpeed(speedKmh);

      // Determine if user is moving
      const moving = smoothedSpeed > SPEED_THRESHOLD;

      // Update state (batched for performance)
      setCurrentSpeed(smoothedSpeed);
      setIsUserOnMove(moving);
      setGpsAccuracy(accuracy);
      setLocationError(null);

      // Store last GPS data for retriggering
      lastGpsDataRef.current = { speed: smoothedSpeed, moving };

      // Update speed chip with retry mechanism
      startSpeedChipRetry(smoothedSpeed, moving);

      // Also try the window function if available (for backwards compatibility)
      if (
        window.updateLocationSpeed &&
        typeof window.updateLocationSpeed === "function"
      ) {
        window.updateLocationSpeed(smoothedSpeed, moving);
      }
    },
    [calculateSmoothedSpeed, startSpeedChipRetry]
  );

  // GPS error handler
  const handlePositionError = useCallback(
    async (error) => {
      console.error("GPS Error:", error.message);

      // Check browser compatibility
      const browserInfo = {
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        vendor: navigator.vendor,
        hasGeolocation: "geolocation" in navigator,
        hasPermissions: "permissions" in navigator,
      };

      // Check permissions if available
      if ("permissions" in navigator) {
        try {
          const result = await navigator.permissions.query({
            name: "geolocation",
          });

          // If permission is prompt, update UI to show waiting for permission
          if (result.state === "prompt") {
            const speedValueElement = document.getElementById("speed-value");
            const speedIndicatorElement =
              document.getElementById("speed-indicator");
            const speedChip = document.getElementById("speed-chip");

            if (speedValueElement && speedIndicatorElement && speedChip) {
              speedChip.style.display = "flex";
              speedValueElement.textContent = "Allow Location";
              speedValueElement.style.color = "#facc15";
              speedIndicatorElement.style.backgroundColor = "#facc15";
              speedIndicatorElement.style.animation =
                "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite";
            }
            return;
          }
        } catch (e) {
          console.error("📍 Failed to query permissions:", e);
        }
      }

      // Detect if we're in incognito mode for better error messages
      let isIncognito = false;
      try {
        isIncognito = await detectIncognitoMode();
      } catch (e) {
        console.error("📍 Failed to detect incognito mode:", e);
      }

      // Provide more specific error messages
      let errorMessage = error.message;
      let chipMessage = "GPS Error";

      switch (error.code) {
        case 1: // PERMISSION_DENIED
          if (isIncognito) {
            errorMessage =
              "Location is blocked in private/incognito mode. Please use regular browsing mode or enable location access in your browser settings.";
            chipMessage = "Private Mode";
          } else {
            errorMessage =
              "Location access was denied. Please enable location services in your browser settings and refresh the page.";
            chipMessage = "Access Denied";
          }
          break;
        case 2: // POSITION_UNAVAILABLE
          errorMessage =
            "Unable to detect your location. Please ensure you have GPS enabled and are in an area with good signal coverage.";
          chipMessage = "No Signal";
          break;
        case 3: // TIMEOUT
          errorMessage =
            "Location request timed out. Please check your GPS settings and try again.";
          chipMessage = "Timeout";
          break;
        default:
          if (isIncognito) {
            errorMessage =
              "Location services may be restricted in private/incognito mode.";
            chipMessage = "Restricted";
          }
          break;
      }

      console.log("📍 Formatted Error:", {
        originalMessage: error.message,
        formattedMessage: errorMessage,
        chipMessage: chipMessage,
      });

      setLocationError(errorMessage);
      setCurrentSpeed(0);
      setIsUserOnMove(false);
      setGpsAccuracy(null);

      // Update speed chip with error
      const speedValueElement = document.getElementById("speed-value");
      const speedIndicatorElement = document.getElementById("speed-indicator");
      const speedChip = document.getElementById("speed-chip");

      if (speedValueElement && speedIndicatorElement && speedChip) {
        speedChip.style.display = "flex";
        speedValueElement.textContent = chipMessage;
        speedValueElement.style.color = "#ef4444";
        speedIndicatorElement.style.backgroundColor = "#ef4444";
        speedIndicatorElement.style.animation = "none";
      }

      // If permission denied, try to guide user
      if (error.code === 1) {
        // Add browser-specific instructions
        const isChrome = navigator.userAgent.includes("Chrome");
        const isSafari =
          navigator.userAgent.includes("Safari") &&
          !navigator.userAgent.includes("Chrome");
        const isFirefox = navigator.userAgent.includes("Firefox");

        let instructions = "\nTo enable location access:";
        if (isChrome) {
          instructions +=
            '\n1. Click the lock/info icon in the address bar\n2. Click "Site settings"\n3. Allow location access\n4. Refresh the page';
        } else if (isSafari) {
          instructions +=
            "\n1. Click Safari > Preferences > Websites > Location\n2. Allow location access for this website\n3. Refresh the page";
        } else if (isFirefox) {
          instructions +=
            "\n1. Click the shield/lock icon in the address bar\n2. Allow location access\n3. Refresh the page";
        }
      }
    },
    [detectIncognitoMode]
  );

  // Page Visibility API handler
  useEffect(() => {
    const handleVisibilityChange = () => {
      const isVisible = !document.hidden;
      isTabActiveRef.current = isVisible;

      if (isMovementTrackingEnabled) {
        if (isVisible) {
          // Tab became visible - restart GPS tracking after a short delay

          setTimeout(() => {
            if (isTabActiveRef.current && isMovementTrackingEnabled) {
              startLocationTracking();
            }
          }, 1000); // 1 second delay to allow browser to fully activate
        } else {
          // Tab became hidden - pause GPS tracking to save battery

          if (watchIdRef.current) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
          }
        }
      }
    };

    // Add visibility change listener
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Set initial state
    isTabActiveRef.current = !document.hidden;

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isMovementTrackingEnabled]);

  // Start location tracking with optimized settings
  const startLocationTracking = useCallback(() => {
    // Prevent multiple simultaneous GPS initialization attempts
    if (isInitializingGpsRef.current) {
      return;
    }

    // Don't start tracking if tab is not active
    if (!isTabActiveRef.current) {
      return;
    }

    if (!("geolocation" in navigator)) {
      setLocationError("Geolocation not supported");
      return;
    }

    // Set initialization flag
    isInitializingGpsRef.current = true;

    if (watchIdRef.current) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    // Clear any existing GPS timeout
    if (gpsTimeoutRef.current) {
      clearTimeout(gpsTimeoutRef.current);
      gpsTimeoutRef.current = null;
    }

    // Show loading state in speed chip
    const speedValueElement = document.getElementById("speed-value");
    const speedIndicatorElement = document.getElementById("speed-indicator");
    const speedChip = document.getElementById("speed-chip");

    if (speedValueElement && speedIndicatorElement && speedChip) {
      speedChip.style.display = "flex";
      speedValueElement.textContent = "Getting GPS...";
      speedValueElement.style.color = "#facc15";
      speedIndicatorElement.style.backgroundColor = "#facc15";
      speedIndicatorElement.style.animation =
        "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite";
    }

    // Set a maximum timeout for GPS initialization (15 seconds - reduced from 30)
    gpsTimeoutRef.current = setTimeout(() => {
      console.error("📍 GPS initialization timeout after 15 seconds");

      // Clear initialization flag
      isInitializingGpsRef.current = false;

      // Clear watch if still running
      if (watchIdRef.current) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }

      // Update UI to show timeout
      const speedValueElement = document.getElementById("speed-value");
      const speedIndicatorElement = document.getElementById("speed-indicator");
      const speedChip = document.getElementById("speed-chip");

      if (speedValueElement && speedIndicatorElement && speedChip) {
        speedChip.style.display = "flex";
        speedValueElement.textContent = "GPS Timeout";
        speedValueElement.style.color = "#ef4444";
        speedIndicatorElement.style.backgroundColor = "#ef4444";
        speedIndicatorElement.style.animation = "none";
      }

      setLocationError(
        "GPS initialization timed out. Please check your location settings and try again."
      );
      gpsTimeoutRef.current = null;
    }, 15000); // Reduced timeout to 15 seconds

    // Function to retry GPS initialization - reduced retries and better handling
    const retryGPS = (retryCount = 0, maxRetries = 1) => {
      // Reduced from 3 to 1 retry
      // Don't retry if tab is not active or if we're no longer initializing
      if (!isTabActiveRef.current || !isInitializingGpsRef.current) {
        isInitializingGpsRef.current = false;
        return;
      }

      const timeoutDuration = 8000; // Reduced to 8 seconds for faster response

      navigator.geolocation.getCurrentPosition(
        (position) => {
          // Check if tab is still active and we're still initializing
          if (!isTabActiveRef.current || !isInitializingGpsRef.current) {
            isInitializingGpsRef.current = false;
            return;
          }

          // Clear the GPS timeout since we got a successful response
          if (gpsTimeoutRef.current) {
            clearTimeout(gpsTimeoutRef.current);
            gpsTimeoutRef.current = null;
          }

          // Clear initialization flag - GPS is now successfully started
          isInitializingGpsRef.current = false;

          // Initial position received, start watching

          // Update UI immediately with initial position
          handlePositionUpdate(position);

          // Start watching position
          watchIdRef.current = navigator.geolocation.watchPosition(
            (pos) => {
              // Only process updates if tab is active
              if (isTabActiveRef.current) {
                handlePositionUpdate(pos);
              }
            },
            (error) => {
              console.error("📍 Watch position error:", error);
              handlePositionError(error);
            },
            {
              enableHighAccuracy: true,
              timeout: 15000, // Longer timeout for watch position
              maximumAge: 10000, // Allow older readings for watch position
              distanceFilter: 5,
            }
          );
        },
        (error) => {
          console.error("📍 Initial GPS position error:", error);

          // Don't retry if tab is not active or we're no longer initializing
          if (!isTabActiveRef.current || !isInitializingGpsRef.current) {
            isInitializingGpsRef.current = false;
            return;
          }

          // If timeout and we haven't exceeded max retries, try again
          if (error.code === 3 && retryCount < maxRetries) {
            setTimeout(() => {
              if (isTabActiveRef.current && isInitializingGpsRef.current) {
                // Check if still active before retrying
                retryGPS(retryCount + 1, maxRetries);
              } else {
                isInitializingGpsRef.current = false;
              }
            }, 2000); // 2 second delay between retries
          } else {
            // Handle error and update UI
            console.error("📍 Final GPS error, stopping retries:", error);

            // Clear initialization flag
            isInitializingGpsRef.current = false;

            // Clear the GPS timeout since we're handling the error
            if (gpsTimeoutRef.current) {
              clearTimeout(gpsTimeoutRef.current);
              gpsTimeoutRef.current = null;
            }

            handlePositionError(error);
          }
        },
        {
          enableHighAccuracy: true,
          timeout: timeoutDuration,
          maximumAge: 0, // Force fresh reading for initial position
        }
      );
    };

    // Start the initial GPS request with retry mechanism
    retryGPS();
  }, [handlePositionUpdate, handlePositionError]);

  // Stop location tracking
  const stopLocationTracking = useCallback(() => {
    // Clear initialization flag
    isInitializingGpsRef.current = false;

    if (watchIdRef.current) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    // Clear GPS timeout
    if (gpsTimeoutRef.current) {
      clearTimeout(gpsTimeoutRef.current);
      gpsTimeoutRef.current = null;
    }

    // Clear any pending speed chip retries
    if (pendingSpeedUpdateRef.current) {
      clearInterval(pendingSpeedUpdateRef.current);
      pendingSpeedUpdateRef.current = null;
    }

    // Reset state
    setCurrentSpeed(0);
    setIsUserOnMove(false);
    setGpsAccuracy(null);
    setLocationError(null);
    speedHistoryRef.current = [];

    // Hide speed chip
    if (
      window.hideLocationSpeed &&
      typeof window.hideLocationSpeed === "function"
    ) {
      window.hideLocationSpeed();
    }
  }, []);

  // Toggle location tracking
  const toggleLocationEnabled = useCallback((enabled) => {
    setIsMovementTrackingEnabled(enabled);
    localStorage.setItem("movementTrackingEnabled", enabled.toString());

    if (enabled) {
      startLocationTracking();
    } else {
      stopLocationTracking();
    }
  }, []);

  // Toggle movement tracking
  const toggleMovementTracking = useCallback((enabled) => {
    setIsMovementTrackingEnabled(enabled);
    localStorage.setItem("movementTrackingEnabled", enabled.toString());
    // you already start/stop tracking elsewhere
  }, []);

  // Effect to manage location tracking based on settings
  useEffect(() => {
    // Debounce the GPS start/stop to prevent rapid successive calls during navigation
    const timeoutId = setTimeout(() => {
      if (isMovementTrackingEnabled) {
        startLocationTracking();
      } else {
        stopLocationTracking();
      }
    }, 100); // 100ms debounce

    // Cleanup on unmount
    return () => {
      clearTimeout(timeoutId);
      // Don't call stopLocationTracking here as it might interfere with navigation
    };
  }, [isMovementTrackingEnabled]);

  // Get user on move status (used by alerts)
  const getUserOnMove = useCallback(() => {
    return !isMovementTrackingEnabledRef.current || isUserOnMoveRef.current;
  }, []);

  // Function to trigger speed chip update (used when components remount)
  const triggerSpeedChipUpdate = useCallback(() => {
    if (lastGpsDataRef.current) {
      const { speed, moving } = lastGpsDataRef.current;

      startSpeedChipRetry(speed, moving);
    }
  }, [startSpeedChipRetry]);

  // Make triggerSpeedChipUpdate available globally for WebcamDialog to call
  useEffect(() => {
    window.triggerSpeedChipUpdate = triggerSpeedChipUpdate;

    return () => {
      delete window.triggerSpeedChipUpdate;
    };
  }, [triggerSpeedChipUpdate]);

  const value = useMemo(
    () => ({
      // State (UI panels that actually display speed/accuracy can consume these)
      isMovementTrackingEnabled,
      currentSpeed,
      isUserOnMove,
      locationError,
      gpsAccuracy,
      isIncognitoMode,

      // Actions
      toggleMovementTracking,

      // Stable selector used by detection without causing re-renders
      getUserOnMove,

      // Utils
      speedThreshold: 5,
    }),
    [
      isMovementTrackingEnabled,
      currentSpeed,
      isUserOnMove,
      locationError,
      gpsAccuracy,
      isIncognitoMode,
      getUserOnMove,
    ]
  );

  return (
    <LocationContext.Provider value={value}>
      {children}
    </LocationContext.Provider>
  );
};
