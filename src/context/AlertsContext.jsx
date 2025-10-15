import React, {
  createContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import {
  setFocusDuration as updateTimeoutManagerFocusDuration,
  setGlobalAlertTimeout,
} from "@/alerts/timeoutManager";
import { useLocation } from "@/contexts/LocationContext";

// Detection classes data
export const detectionClasses = [
  {
    id: 1,
    name: "Person",
    icon: "👤",
    color: "bg-blue-100 text-blue-800",
    hebrewName: "בן אדם",
    englishName: "person",
  },
  {
    id: 2,
    name: "Car",
    icon: "🚗",
    color: "bg-green-100 text-green-800",
    hebrewName: "מכונית",
    englishName: "car",
  },
  {
    id: 3,
    name: "Motorcycle",
    icon: "🏍️",
    color: "bg-yellow-100 text-yellow-800",
    hebrewName: "אופנוע",
    englishName: "motorcycle",
  },
  {
    id: 4,
    name: "Bicycle",
    icon: "🚲",
    color: "bg-cyan-100 text-cyan-800",
    hebrewName: "אופניים",
    englishName: "bicycle",
  },
  {
    id: 5,
    name: "Truck",
    icon: "🚚",
    color: "bg-purple-100 text-purple-800",
    hebrewName: "משאית",
    englishName: "truck",
  },
  {
    id: 6,
    name: "Bus",
    icon: "🚌",
    color: "bg-pink-100 text-pink-800",
    hebrewName: "אוטובוס",
    englishName: "bus",
  },
  {
    id: 7,
    name: "Traffic Light Red",
    icon: "🔴",
    color: "bg-red-100 text-red-800",
    hebrewName: "רמזור אדום",
    englishName: "traffic light red",
  },
  {
    id: 8,
    name: "Traffic Light Green",
    icon: "🟢",
    color: "bg-green-100 text-green-800",
    hebrewName: "רמזור ירוק",
    englishName: "traffic light green",
  },
  {
    id: 9,
    name: "Traffic Light NA",
    icon: "⚪",
    color: "bg-gray-100 text-gray-800",
    hebrewName: "רמזור לא זמין",
    englishName: "traffic light na",
  },
  {
    id: 10,
    name: "Pothole",
    icon: "🕳️",
    color: "bg-indigo-100 text-indigo-800",
    hebrewName: "בור",
    englishName: "pothole",
  },
];

// Alert types
export const alertTypes = [
  {
    id: "box",
    name: "Box Alert",
    icon: "Square",
    description: "Visual bounding box overlay",
  },
  {
    id: "voice",
    name: "Voice Alert",
    icon: "Volume2",
    description: "Audio notification",
  },
  {
    id: "focus",
    name: "Focus Alert",
    icon: "Target",
    description: "Camera focus tracking",
  },
];

// Default enabled classes for each alert type - using exact names from labels.json
// roadxpert_x1 model names
const defaultBoxClasses = [
  "person",
  "car",
  "bicycle",
  "motorcycle",
  "bus",
  "truck",
  "traffic light red",
  "traffic light green",
  "traffic light na",
  "pothole",
];

const defaultFocusClasses = [];

const defaultVoiceClasses = ["person", "car", "pothole"];

// Create name mapping for lookups - support both Hebrew and English
const hebrewToIdMap = {};
const englishToIdMap = {};
const idToHebrewMap = {};
const idToEnglishMap = {};

detectionClasses.forEach((cls) => {
  hebrewToIdMap[cls.hebrewName] = cls.id;
  englishToIdMap[cls.englishName] = cls.id;
  idToHebrewMap[cls.id] = cls.hebrewName;
  idToEnglishMap[cls.id] = cls.englishName;
});

const AlertsContext = createContext();

export { AlertsContext }; // Export the context itself

// LocalStorage utility functions
const STORAGE_KEYS = {
  ALERTS: "alertsConfig",
  ROI: "regionOfInterest",
  ROI_VISIBILITY: "roiVisibility",
  SENSITIVITY: "alertsSensitivity",
  FOCUS_DURATION: "alertsFocusDuration",
  USER_ON_MOVE: "alertsUserOnMove",
  ALERT_TIMEOUT: "alertTimeout", // Unified timeout for all alert types
  VOICE_MODES: "alertsVoiceModes",
};

const saveToStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Error saving ${key} to localStorage:`, error);
  }
};

const loadFromStorage = (key, defaultValue) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : defaultValue;
  } catch (error) {
    console.error(`Error loading ${key} from localStorage:`, error);
    return defaultValue;
  }
};

export const AlertsProvider = ({ children }) => {
  // Get location context for movement tracking
  const { getUserOnMove: getLocationUserOnMove } = useLocation();

  // Initialize with defaults based on the original userState.js behavior
  const getInitialAlerts = () => {
    const initialAlerts = {};

    // Set default box alerts (enabled by default for specific classes)
    detectionClasses.forEach((cls) => {
      if (defaultBoxClasses.includes(cls.englishName)) {
        console.log(`Enabling default box alert for class: ${cls.englishName}`);
        initialAlerts[`${cls.id}-box`] = true;
        initialAlerts[`${cls.id}-voice`] = true;
      }
    });
    console.log("Initial alerts state:", initialAlerts);

    return initialAlerts;
  };

  const getInitialRoi = () => {
    const initialRoi = {};

    // Default all ROI to disabled
    detectionClasses.forEach((cls) => {
      initialRoi[cls.id] = false;
    });

    return initialRoi;
  };

  // Region of Interest state - default all to enabled
  const [regionOfInterest, setRegionOfInterest] = useState(() =>
    loadFromStorage(STORAGE_KEYS.ROI, getInitialRoi())
  );

  // Alert configuration state - format: { "classId-alertType": boolean }
  const [alerts, setAlerts] = useState(() =>
    loadFromStorage(STORAGE_KEYS.ALERTS, getInitialAlerts())
  );

  const [voiceModes, setVoiceModes] = useState(() =>
    loadFromStorage(STORAGE_KEYS.VOICE_MODES, {})
  );

  // User movement state
  const [isUserOnMove, setIsUserOnMove] = useState(() =>
    loadFromStorage(STORAGE_KEYS.USER_ON_MOVE, true)
  );

  // Sensitivity state - controls model confidence threshold (0.2 to 0.9)
  const [sensitivity, setSensitivity] = useState(() =>
    loadFromStorage(STORAGE_KEYS.SENSITIVITY, 0.3)
  );

  // Focus duration state - controls how long focus highlight stays active
  // Values: 1 = 1 second, 2 = 2 seconds, 3 = 3 seconds, 4 = always on (full time)
  const [focusDuration, setFocusDuration] = useState(() =>
    loadFromStorage(STORAGE_KEYS.FOCUS_DURATION, 1)
  );

  // ROI visibility state - controls whether ROI polygons are displayed on camera
  const [roiVisibility, setRoiVisibility] = useState(() =>
    loadFromStorage(STORAGE_KEYS.ROI_VISIBILITY, true)
  );

  // Alert timeout settings - controls cooldown periods for voice and focus alerts
  const [alertTimeout, setAlertTimeout] = useState(
    () => loadFromStorage(STORAGE_KEYS.ALERT_TIMEOUT, 10) // Default: 10 seconds
  );

  // Auto-save to localStorage when state changes
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.ROI, regionOfInterest);
  }, [regionOfInterest]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.ALERTS, alerts);
  }, [alerts]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.USER_ON_MOVE, isUserOnMove);
  }, [isUserOnMove]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.SENSITIVITY, sensitivity);
  }, [sensitivity]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.FOCUS_DURATION, focusDuration);
  }, [focusDuration]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.ROI_VISIBILITY, roiVisibility);

    // Clear ROI rendering cache when visibility setting changes
    if (window.clearRoiCache) {
      window.clearRoiCache();
    }
  }, [roiVisibility]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.ALERT_TIMEOUT, alertTimeout);
  }, [alertTimeout]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.VOICE_MODES, voiceModes);
  }, [voiceModes]);

  useEffect(() => {
    updateTimeoutManagerFocusDuration(focusDuration);
  }, [focusDuration]);

  useEffect(() => {
    try {
      setGlobalAlertTimeout(alertTimeout);
    } catch (error) {
      console.error(`Error setting alert timeout:`, error);
    }
  }, [alertTimeout]);

  // Helper: Get class ID from Hebrew name
  const getClassIdFromHebrew = useCallback((hebrewName) => {
    return hebrewToIdMap[hebrewName];
  }, []);

  // Helper: Get class ID from English name
  const getClassIdFromEnglish = useCallback((englishName) => {
    return englishToIdMap[englishName];
  }, []);

  // Helper: Get class ID from any name (Hebrew or English)
  const getClassIdFromName = useCallback((name) => {
    // Try English first (for roadxpert_x1), then Hebrew (for yolov11n)
    return englishToIdMap[name] || hebrewToIdMap[name];
  }, []);

  // Helper: Get English name from class ID
  const getEnglishFromClassId = useCallback((classId) => {
    return idToEnglishMap[classId];
  }, []);

  // Helper: Get Hebrew name from class ID
  const getHebrewFromClassId = useCallback((classId) => {
    return idToHebrewMap[classId];
  }, []);

  // Alert enablement checkers - Note: order matters for dependencies

  // Define ROI checker first since box alerts depend on it
  const isUserEnabledForRoi = useCallback(
    (cls) => {
      const classId = getClassIdFromName(cls);
      if (!classId) return false; // Default to disabled if class not found
      // Check if explicitly set, otherwise default to disabled
      const roiKey = classId;
      if (roiKey in regionOfInterest) {
        return regionOfInterest[roiKey];
      }
      return false; // Default to disabled
    },
    [regionOfInterest, getClassIdFromName]
  );

  const isUserEnabledForBox = useCallback(
    (cls) => {
      const classId = getClassIdFromName(cls);

      if (!classId) {
        // Fallback to checking English name directly
        const result = defaultBoxClasses.includes(cls);
        return result;
      }
      // Check if explicitly set in alerts state, otherwise use default
      const alertKey = `${classId}-box`;
      if (alertKey in alerts) {
        return alerts[alertKey];
      }
      // Default behavior: enabled for default classes
      const defaultResult = defaultBoxClasses.includes(cls);
      return defaultResult;
    },
    [alerts, getClassIdFromName]
  );

  const isUserEnabledForFocus = useCallback(
    (cls) => {
      const classId = getClassIdFromName(cls);
      const alertEnabled = classId
        ? alerts[`${classId}-focus`] === true
        : defaultFocusClasses.includes(cls);

      // Focus alerts only work when user is moving (from location context)
      return alertEnabled && getLocationUserOnMove();
    },
    [alerts, getClassIdFromName, getLocationUserOnMove]
  );

  const isUserEnabledForVoice = useCallback(
    (cls) => {
      const classId = getClassIdFromName(cls);
      console.log(
        `Checking voice alert for class: ${cls}, resolved ID: ${classId}`
      );
      console.log(`Current alerts state:`, alerts);
      const alertEnabled = classId
        ? alerts[`${classId}-voice`] === true
        : defaultVoiceClasses.includes(cls);

      // Voice alerts only work when user is moving (from location context)
      // return alertEnabled && getLocationUserOnMove();
      return alertEnabled;
    },
    [alerts, getClassIdFromName, getLocationUserOnMove]
  );

  const isUserEnabledForVoiceDropDown = useCallback(
    (cls) => {
      const classId = getClassIdFromName(cls);
      const alertEnabled = classId
        ? alerts[`${classId}-voice`] === true
        : defaultVoiceClasses.includes(cls);

      // Voice alerts only work when user is moving (from location context)
      return alertEnabled;
    },
    [alerts, getClassIdFromName, getLocationUserOnMove]
  );

  // User movement checker - now uses location context
  const getUserOnMove = useCallback(
    () => getLocationUserOnMove(),
    [getLocationUserOnMove]
  );

  // ROI management
  const handleRegionToggle = useCallback((classId) => {
    setRegionOfInterest((prev) => ({
      ...prev,
      [classId]: !prev[classId],
    }));

    // Clear ROI rendering cache when ROI settings change
    if (window.clearRoiCache) {
      window.clearRoiCache();
    }
  }, []);

  const toggleAllRegions = useCallback(() => {
    const allEnabled = detectionClasses.every(
      (cls) => regionOfInterest[cls.id]
    );
    const newState = {};
    detectionClasses.forEach((cls) => {
      newState[cls.id] = !allEnabled;
    });
    setRegionOfInterest(newState);

    // Clear ROI rendering cache when ROI settings change
    if (window.clearRoiCache) {
      window.clearRoiCache();
    }
  }, [regionOfInterest]);

  // Alert management
  const handleAlertToggle = useCallback((classId, alertType) => {
    const alertKey = `${classId}-${alertType}`;

    setAlerts((prev) => {
      const newAlerts = { ...prev };
      newAlerts[alertKey] = !prev[alertKey];

      // Log the change for debugging
      console.log(`Alert ${alertKey} changed to: ${newAlerts[alertKey]}`);

      // Save to localStorage
      saveToStorage(STORAGE_KEYS.ALERTS, newAlerts);

      return newAlerts;
    });
  }, []);

  const setBoxEnabled = useCallback(
    (label, enabled) => {
      const classId = getClassIdFromName(label);
      if (classId) {
        const alertKey = `${classId}-box`;
        setAlerts((prev) => {
          const newAlerts = { ...prev };
          newAlerts[alertKey] = enabled;
          saveToStorage(STORAGE_KEYS.ALERTS, newAlerts);
          return newAlerts;
        });
      }
    },
    [getClassIdFromName]
  );

  const setVoiceMode = useCallback((classId, mode) => {
    setVoiceModes((prev) => {
      const updated = { ...prev, [classId]: mode };
      saveToStorage(STORAGE_KEYS.VOICE_MODES, updated);
      return updated;
    });
  }, []);

  const setFocusEnabled = useCallback(
    (label, enabled) => {
      const classId = getClassIdFromName(label);
      if (classId) {
        const alertKey = `${classId}-focus`;
        setAlerts((prev) => {
          const newAlerts = { ...prev };
          newAlerts[alertKey] = enabled;
          saveToStorage(STORAGE_KEYS.ALERTS, newAlerts);
          return newAlerts;
        });
      }
    },
    [getClassIdFromName]
  );

  const setVoiceEnabled = useCallback(
    (label, enabled) => {
      const classId = getClassIdFromName(label);
      if (classId) {
        const alertKey = `${classId}-voice`;
        setAlerts((prev) => {
          const newAlerts = { ...prev };
          newAlerts[alertKey] = enabled;
          saveToStorage(STORAGE_KEYS.ALERTS, newAlerts);
          return newAlerts;
        });
      }
    },
    [getClassIdFromName]
  );

  const setRoiEnabled = useCallback(
    (label, enabled) => {
      const classId = getClassIdFromName(label);
      if (classId) {
        handleRegionToggle(classId);
      }
    },
    [getClassIdFromName, handleRegionToggle]
  );

  // Helper: Get active alerts count for a class
  const getActiveAlertsCount = useCallback(
    (classId) => {
      return alertTypes.filter((type) => alerts[`${classId}-${type.id}`])
        .length;
    },
    [alerts]
  );

  // Helper: Get total active alerts count
  const getTotalActiveAlertsCount = useCallback(() => {
    return Object.values(alerts).filter(Boolean).length;
  }, [alerts]);

  // Helper: Get ROI enabled count
  const getRoiEnabledCount = useCallback(() => {
    return Object.values(regionOfInterest).filter(Boolean).length;
  }, [regionOfInterest]);

  // Helper: Get configured classes count
  const getConfiguredClassesCount = useCallback(() => {
    return detectionClasses.filter((cls) => getActiveAlertsCount(cls.id) > 0)
      .length;
  }, [getActiveAlertsCount]);

  const value = useMemo(
    () => ({
      // Data
      detectionClasses,
      alertTypes,

      voiceModes,
      setVoiceMode,

      // State
      regionOfInterest,
      setRegionOfInterest,
      alerts,
      setAlerts,
      isUserOnMove, // kept for UI toggles; not used by detection path
      setIsUserOnMove, // ^
      sensitivity,
      setSensitivity,
      focusDuration,
      setFocusDuration,
      roiVisibility,
      setRoiVisibility,
      alertTimeout,
      setAlertTimeout,

      // Checkers used by detection (stable)
      isUserEnabledForBox,
      isUserEnabledForFocus,
      isUserEnabledForVoice,
      isUserEnabledForVoiceDropDown,
      isUserEnabledForRoi,
      getUserOnMove,

      // Legacy setters / ROI management / Alert management
      setBoxEnabled,
      setFocusEnabled,
      setVoiceEnabled,
      setRoiEnabled,
      handleRegionToggle,
      toggleAllRegions,
      handleAlertToggle,

      // Helpers
      getActiveAlertsCount,
      getTotalActiveAlertsCount,
      getRoiEnabledCount,
      getConfiguredClassesCount,
      getClassIdFromHebrew,
      getClassIdFromEnglish,
      getClassIdFromName,
      getEnglishFromClassId,
      getHebrewFromClassId,
    }),
    [
      voiceModes,
      regionOfInterest,
      alerts,
      isUserOnMove,
      sensitivity,
      focusDuration,
      roiVisibility,
      alertTimeout,
      // functions
      isUserEnabledForBox,
      isUserEnabledForFocus,
      isUserEnabledForVoice,
      isUserEnabledForVoiceDropDown,
      isUserEnabledForRoi,
      getUserOnMove,
      setBoxEnabled,
      setFocusEnabled,
      setVoiceEnabled,
      setRoiEnabled,
      handleRegionToggle,
      toggleAllRegions,
      handleAlertToggle,
      getActiveAlertsCount,
      getTotalActiveAlertsCount,
      getRoiEnabledCount,
      getConfiguredClassesCount,
      getClassIdFromHebrew,
      getClassIdFromEnglish,
      getClassIdFromName,
      getEnglishFromClassId,
      getHebrewFromClassId,
    ]
  );
  return (
    <AlertsContext.Provider value={value}>{children}</AlertsContext.Provider>
  );
};
