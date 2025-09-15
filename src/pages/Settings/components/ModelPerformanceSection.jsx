import { useRuntime } from "@/contexts/RuntimeContext.jsx";
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Monitor,
  ChevronDown,
  ChevronUp,
  Rocket,
  Zap,
  Cpu,
  Loader2,
} from "lucide-react";
import * as tf from "@tensorflow/tfjs";
import { useState, useEffect, useMemo } from "react";

export default function ModelPerformanceSection({
  collapsedSections,
  toggleSection,
}) {
  const { runtime, switchRuntime, isChangingBackend, getRuntimeLabel } =
    useRuntime();

  // Model Performance state - maps performance levels to runtime backends
  const [modelPerformance, setModelPerformance] = useState("unlimited"); // Default to ultimate (WebGL)
  const [memoryInfo, setMemoryInfo] = useState(null);
  const [backendInfo, setBackendInfo] = useState(null);
  const [isInitialized, setIsInitialized] = useState(false); // Track if we've initialized
  const [performanceData, setPerformanceData] = useState({
    fps: 0,
    frame_runtime: 0,
    inferenceTime: 0,
    isActive: false,
  });

  // Performance level mapping - using useMemo to avoid initialization order issues
  const performanceLevels = useMemo(
    () => ({
      unlimited: {
        runtime: "webgl", // Enhanced mode for future
        label: "Ultimate",
        description: "Future powerful GPU processing up to the device limits",
        details:
          "WebGL backend with GPU acceleration - enhanced features coming soon",
        icon: Rocket,
        color: "text-purple-600",
        bgColor: "bg-gradient-to-br from-purple-50/80 to-pink-50/80 backdrop-blur-sm",
        borderColor: "border-purple-200/50",
        disabled: false,
        maxFps: null, // Unlimited FPS
      },
      amazing: {
        runtime: "webgl",
        label: "Amazing",
        description:
          "High-speed GPU processing with 10 FPS limit for battery efficiency",
        details:
          "WebGL backend with GPU acceleration - fastest inference speed with consistent 10 FPS limit",
        icon: Zap,
        color: "text-emerald-600",
        bgColor: "bg-gradient-to-br from-emerald-50/80 to-green-50/80 backdrop-blur-sm",
        borderColor: "border-emerald-200/50",
        disabled: false,
        maxFps: 10, // Always 10 FPS limit for Amazing mode
      },
      normal: {
        runtime: "wasm",
        label: "Normal",
        description: "Reliable CPU processing with WebAssembly optimization",
        details:
          "WebAssembly backend with CPU processing - balanced performance",
        icon: Cpu,
        color: "text-blue-600",
        bgColor: "bg-gradient-to-br from-blue-50/80 to-cyan-50/80 backdrop-blur-sm",
        borderColor: "border-blue-200/50",
        disabled: false,
        maxFps: null, // Conservative FPS for CPU mode
      },
    }),
    []
  );

  // Update memory info periodically
  useEffect(() => {
    const updateInfo = () => {
      try {
        setMemoryInfo(tf.memory());
        setBackendInfo({
          current: tf.getBackend(),
          available: ["wasm", "webgl"],
        });

        // Load historical FPS data for current runtime
        const loadHistoricalFps = () => {
          try {
            const history = JSON.parse(
              localStorage.getItem("fpsHistory") || "[]"
            );
            // Use tf.getBackend() for filtering since that's what was used when saving
            const currentBackend = tf.getBackend();
            const currentRuntimeHistory = history.filter(
              (entry) => entry.runtime === currentBackend
            );

            if (currentRuntimeHistory.length > 0) {
              const avgFps =
                currentRuntimeHistory.reduce(
                  (sum, entry) => sum + entry.fps,
                  0
                ) / currentRuntimeHistory.length;
              const avgFrameTime =
                currentRuntimeHistory.reduce(
                  (sum, entry) => sum + entry.frameRuntime,
                  0
                ) / currentRuntimeHistory.length;

              setPerformanceData({
                fps: avgFps.toFixed(2),
                frame_runtime: avgFrameTime.toFixed(2),
                sampleCount: currentRuntimeHistory.length,
                runtime: runtime,
                isActive: true,
                isHistorical: true,
              });
            } else {
              setPerformanceData((prev) => ({
                ...prev,
                isActive: false,
                isHistorical: false,
              }));
            }
          } catch (error) {
            console.error("Error loading FPS history:", error);
          }
        };

        loadHistoricalFps();

        // Also check for live data if available
        if (
          window.globalPerformanceData &&
          window.globalPerformanceData.runtime === runtime
        ) {
          const age = Date.now() - window.globalPerformanceData.lastUpdated;
          if (age < 10000) {
            // If data is less than 10 seconds old
            setPerformanceData((prev) => ({
              ...prev,
              ...window.globalPerformanceData,
              isActive: true,
              isHistorical: false,
            }));
          }
        }
      } catch (error) {
        console.error("Error getting TensorFlow info:", error);
      }
    };

    updateInfo();
    const interval = setInterval(updateInfo, 2000);
    return () => clearInterval(interval);
  }, [runtime]);

  // Initialize model performance based on current runtime (only on mount)
  useEffect(() => {
    const initializePerformanceLevel = async () => {
      if (!isInitialized && runtime) {
        // First, check what runtime is actually running
        const actualBackend = tf.getBackend();
        // Check if RuntimeContext is out of sync with actual backend
        if (runtime !== actualBackend) {
          // Update RuntimeContext to match actual backend
          try {
            await switchRuntime(actualBackend);
          } catch (error) {
            console.warn(`❌ Failed to sync RuntimeContext:`, error);
          }
        }

        // Find the performance level that matches the actual running backend
        const actualMatchingLevel = Object.keys(performanceLevels).find(
          (level) =>
            performanceLevels[level].runtime === actualBackend &&
            !performanceLevels[level].disabled
        );

        // Try to get the saved performance level from localStorage
        const savedPerformanceLevel = localStorage.getItem(
          "modelPerformanceLevel"
        );

        if (savedPerformanceLevel && performanceLevels[savedPerformanceLevel]) {
          const savedLevelRuntime =
            performanceLevels[savedPerformanceLevel].runtime;

          // Check if the saved level matches the actual runtime
          if (savedLevelRuntime === actualBackend) {
            // Perfect match - use the saved preference
            setModelPerformance(savedPerformanceLevel);
          } else {
            // Mismatch - the system fell back to a different runtime
            if (actualMatchingLevel) {
              // Update to match actual runtime
              setModelPerformance(actualMatchingLevel);
              localStorage.setItem(
                "modelPerformanceLevel",
                actualMatchingLevel
              );
            }
          }
        } else {
          // No saved preference, default to unlimited (ultimate mode)
          setModelPerformance("unlimited");
          localStorage.setItem("modelPerformanceLevel", "unlimited");
          // Switch to WebGL runtime for unlimited mode
          try {
            await switchRuntime("webgl");
          } catch (error) {
            console.warn("Failed to switch to WebGL for unlimited mode, falling back to actual runtime:", error);
            if (actualMatchingLevel) {
              setModelPerformance(actualMatchingLevel);
              localStorage.setItem("modelPerformanceLevel", actualMatchingLevel);
            }
          }
        }

        setIsInitialized(true);
      }
    };

    initializePerformanceLevel();
  }, [runtime, isInitialized, performanceLevels, switchRuntime]);

  // Handle performance level change
  const handlePerformanceChange = async (newPerformance) => {
    const targetRuntime = performanceLevels[newPerformance].runtime;

    setModelPerformance(newPerformance);

    // Save the performance level selection to localStorage
    localStorage.setItem("modelPerformanceLevel", newPerformance);

    if (targetRuntime !== runtime) {
      await switchRuntime(targetRuntime);
    }
  };

  // Helper function to get readable runtime label
  const getBackendLabel = (runtime) => {
    switch (runtime) {
      case "webgl":
        return "WebGL (GPU)";
      case "wasm":
        return "WebAssembly (CPU)";
      case "cpu":
        return "CPU (Fallback)";
      default:
        return runtime || "Loading...";
    }
  };

  return (
    <>
      <CardHeader
        className="p-4 cursor-pointer sm:p-6 hover:bg-white/10 transition-all duration-200 rounded-t-2xl"
        onClick={() => toggleSection("modelPerformance")}
      >
        <div className="relative">
          <div className="absolute top-0 right-0">
            <Badge
              variant="outline"
              className="flex items-center gap-2 text-xs bg-white/30 border-white/40 backdrop-blur-sm"
            >
              {(() => {
                const currentLevel = performanceLevels[modelPerformance];
                const IconComponent = currentLevel?.icon || Monitor;
                return (
                  <>
                    <IconComponent
                      className={`w-4 h-4 ${
                        currentLevel?.color || "text-gray-600"
                      }`}
                    />
                    {currentLevel?.label || "Loading..."}
                  </>
                );
              })()}
            </Badge>
          </div>
          <div className="absolute bottom-0 right-0">
            {collapsedSections.modelPerformance ? (
              <ChevronDown className="w-8 h-8 sm:w-7 sm:h-7 text-muted-foreground" />
            ) : (
              <ChevronUp className="w-8 h-8 sm:w-7 sm:h-7 text-muted-foreground" />
            )}
          </div>
          <div className="flex gap-4 pr-20 pb-10">
            <Monitor className="w-16 h-16 sm:w-14 sm:h-14 drop-shadow-lg text-gray-900" />
            <div>
              <CardTitle className="text-gray-950 text-xl">Model Performance</CardTitle>
              <CardDescription className="text-gray-900 mt-1">
                Choose between different processing backends -{" "}
                {getRuntimeLabel(runtime)} active
              </CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>
      {!collapsedSections.modelPerformance && (
        <CardContent className="">
          <div className="space-y-6">
            <RadioGroup
              value={modelPerformance}
              onValueChange={handlePerformanceChange}
              className="grid grid-cols-1 gap-3"
            >
              {Object.entries(performanceLevels).map(([key, level]) => {
                const IconComponent = level.icon;
                const isSelected = modelPerformance === key;
                const isChanging =
                  isChangingBackend && modelPerformance === key;

                return (
                  <div
                    key={key}
                    className={`relative rounded-xl border-2 p-4 cursor-pointer transition-all duration-300 hover:shadow-lg ${
                      isSelected
                        ? `${level.borderColor} ${level.bgColor} shadow-md`
                        : "border-white/40 bg-white/20 hover:bg-white/30"
                    } ${
                      level.disabled ? "opacity-50 cursor-not-allowed" : ""
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <RadioGroupItem
                        value={key}
                        id={key}
                        disabled={level.disabled || isChangingBackend}
                        className="mt-1"
                      />
                      <Label htmlFor={key} className="flex-1 cursor-pointer">
                        <div className="flex items-center justify-between w-full">
                          <div className="flex items-center gap-3">
                            <div
                              className={`p-2 rounded-lg ${
                                isSelected ? level.bgColor : "bg-white/30"
                              }`}
                            >
                              {isChanging ? (
                                <Loader2 className="w-8 h-8 text-blue-600 sm:w-7 sm:h-7 animate-spin" />
                              ) : (
                                <IconComponent
                                  className={`w-8 h-8 sm:w-7 sm:h-7 ${level.color} drop-shadow-sm`}
                                />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-gray-950">
                                  {level.label}
                                </span>
                                {isSelected && (
                                  <Badge
                                    variant="secondary"
                                    className="text-xs bg-white/50"
                                  >
                                    Active
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-gray-900">
                                {level.description}
                              </p>
                            </div>
                          </div>
                        </div>
                      </Label>
                    </div>
                  </div>
                );
              })}
            </RadioGroup>

            {/* System Information */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="p-4 rounded-xl bg-white/30 border border-white/40 shadow-sm">
                <h4 className="mb-2 text-sm font-medium text-gray-950">Current Setup</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-900">Backend:</span>
                    <span className="font-medium text-gray-950">
                      {getBackendLabel(runtime)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-900">Mode:</span>
                    <span className="font-medium text-gray-950">
                      {performanceLevels[modelPerformance]?.label}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-900">Status:</span>
                    <Badge
                      variant={isChangingBackend ? "secondary" : "default"}
                      className="text-xs bg-white/50"
                    >
                      {isChangingBackend ? "Switching..." : "Ready"}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white/30 border border-white/40 shadow-sm">
                <h4 className="mb-2 text-sm font-medium text-gray-800">Memory Usage</h4>
                <div className="space-y-1 text-sm">
                  {memoryInfo ? (
                    <>
                      <div className="flex justify-between">
                        <span className="text-gray-600">
                          Tensors:
                        </span>
                        <span className="font-medium text-gray-800">
                          {memoryInfo.numTensors}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Memory:</span>
                        <span className="font-medium text-gray-800">
                          {Math.round(memoryInfo.numBytes / 1024 / 1024)}MB
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">GPU:</span>
                        <span className="font-medium text-gray-800">
                          {runtime === "webgl" ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="text-gray-600">Loading...</div>
                  )}
                </div>
              </div>
            </div>

            {/* Performance Metrics */}
            <div className="p-4 border border-blue-200/50 rounded-xl bg-gradient-to-r from-blue-50/80 to-emerald-50/80 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-medium text-blue-900">
                  Historical Performance Data
                </h4>
                <Badge
                  variant="secondary"
                  className="text-xs text-blue-700 bg-blue-100/80"
                >
                  Detection Paused
                </Badge>
              </div>
              <p className="mb-3 text-xs text-blue-600">
                Live detection is paused while in settings. Data shown
                reflects recent performance.
              </p>
              <div className="space-y-1 text-sm">
                {performanceData.isActive ? (
                  <>
                    <div className="flex justify-between">
                      <span className="text-blue-700">Avg FPS:</span>
                      <span className="font-medium text-emerald-700">
                        {performanceData.fps}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-blue-700">Avg Frame Time:</span>
                      <span className="font-medium text-emerald-700">
                        {performanceData.frame_runtime}ms
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-blue-700">Quality:</span>
                      <Badge
                        variant="outline"
                        className={`text-xs backdrop-blur-sm ${
                          parseFloat(performanceData.fps) >= 20
                            ? "bg-emerald-100/80 text-emerald-700 border-emerald-200/50"
                            : parseFloat(performanceData.fps) >= 10
                            ? "bg-yellow-100/80 text-yellow-700 border-yellow-200/50"
                            : "bg-red-100/80 text-red-700 border-red-200/50"
                        }`}
                      >
                        {parseFloat(performanceData.fps) >= 20
                          ? "Excellent"
                          : parseFloat(performanceData.fps) >= 10
                          ? "Good"
                          : "Poor"}
                      </Badge>
                    </div>
                    {performanceData.sampleCount && (
                      <div className="flex justify-between">
                        <span className="text-blue-700">Samples:</span>
                        <span className="font-medium text-blue-600">
                          {performanceData.sampleCount}/10
                          {performanceData.isHistorical && (
                            <span className="ml-1 text-xs text-blue-500">
                              (saved)
                            </span>
                          )}
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-2 text-center text-blue-600">
                    <span className="text-sm">
                      No performance data for {getBackendLabel(runtime)}
                    </span>
                    <br />
                    <span className="text-xs text-blue-500">
                      Start detection to collect FPS data
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      )}
    </>
  );
} 