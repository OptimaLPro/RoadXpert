import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-webgl';
import '@tensorflow/tfjs-backend-wasm';
import { stopAllDetection, resetDetectionId } from '@/utils/detect';

/**
 * RuntimeContext provides functionality to switch between TensorFlow.js backends:
 * - 'webgl': GPU acceleration (faster, requires compatible GPU)
 * - 'wasm': CPU processing (more compatible, slower)
 * 
 * Usage:
 * 1. Wrap your app with <RuntimeProvider>
 * 2. Use useRuntime() hook to access runtime state and switching functions
 * 3. Models will automatically reload when backend changes
 * 
 * Browser Console Commands:
 * - window.checkRuntime() - Check current runtime
 * - window.switchToGPU() - Switch to GPU (WebGL)
 * - window.switchToCPU() - Switch to CPU (WebAssembly)
 */
const RuntimeContext = createContext();

export const useRuntime = () => {
  const context = useContext(RuntimeContext);
  if (!context) {
    throw new Error('useRuntime must be used within a RuntimeProvider');
  }
  return context;
};

export const RuntimeProvider = ({ children }) => {
  const [runtime, setRuntime] = useState(null);
  const [isChangingBackend, setIsChangingBackend] = useState(false);
  
  // Refs to track switching state and prevent rapid switches
  const switchingTimeoutRef = useRef(null);
  const lastSwitchTimeRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      // Clear any pending switches
      if (switchingTimeoutRef.current) {
        clearTimeout(switchingTimeoutRef.current);
      }
    };
  }, []);

  const switchRuntime = async (targetRuntime) => {
    const now = Date.now();
    const timeSinceLastSwitch = now - lastSwitchTimeRef.current;
    
    // Prevent rapid switches (minimum 1 second between switches)
    if (timeSinceLastSwitch < 1000) {

      return;
    }

    if (isChangingBackend) {

      return;
    }

    if (runtime === targetRuntime) {

      return;
    }

    setIsChangingBackend(true);
    lastSwitchTimeRef.current = now;
    
    // Clear any pending switch timeout
    if (switchingTimeoutRef.current) {
      clearTimeout(switchingTimeoutRef.current);
    }

    try {
      // Stop all detection before switching
      stopAllDetection();
      resetDetectionId();
      
      // Force garbage collection before switch
      if (window.gc) {
        window.gc();
      }
      
      // Dispose all tensors before backend switch
      const memoryBefore = tf.memory();
      
      if (memoryBefore.numTensors > 0) {
        try {
          tf.disposeVariables();
        } catch (error) {
          console.warn('Warning during tensor disposal:', error);
        }
      }

      await tf.setBackend(targetRuntime);
      await tf.ready();
      
      const actualBackend = tf.getBackend();
      
      // Verify the switch was successful
      if (actualBackend !== targetRuntime) {
        console.warn(`Backend mismatch! Requested: ${targetRuntime}, Actual: ${actualBackend}`);
      }
      
      // Only update state if component is still mounted
      if (isMountedRef.current) {
        setRuntime(actualBackend);
      }
      
    } catch (error) {
      console.error(`Runtime switch failed (${targetRuntime}):`, error);
      
      // Try to recover by setting runtime to current backend
      if (isMountedRef.current) {
        setRuntime(tf.getBackend());
      }
    } finally {
      // Use a timeout to prevent rapid state changes
      switchingTimeoutRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          setIsChangingBackend(false);
        }
      }, 500); // 500ms delay to ensure stability
    }
  };

  const getCurrentBackend = () => {
    try {
      return tf.getBackend();
    } catch (error) {
      console.warn('Error getting current backend:', error);
      return 'unknown';
    }
  };

  const getRuntimeLabel = (runtime) => {
    switch (runtime) {
      case 'webgl':
        return 'WebGL (GPU)';
      case 'wasm':
        return 'WebAssembly (CPU)';
      case 'cpu':
        return 'CPU (Fallback)';
      default:
        return runtime || 'Loading...';
    }
  };

  const logRuntimeStatus = () => {
    console.log('Runtime Status:', {
      context: runtime,
      backend: getCurrentBackend(),
      changing: isChangingBackend,
      memory: tf.memory()
    });
  };

  // Initialize backend on mount
  useEffect(() => {
    const initializeBackend = async () => {
      try {
              // Try WebAssembly first (new default)
      const wasmBackend = await import('@tensorflow/tfjs-backend-wasm');
      
      // Fix: Use the correct path for production deployment
      // In production, WASM files are copied to the root directory by viteStaticCopy
      const wasmBasePath = window.location.origin + '/';
      
      wasmBackend.setWasmPaths({
        'tfjs-backend-wasm.wasm': wasmBasePath + 'tfjs-backend-wasm.wasm',
        'tfjs-backend-wasm-simd.wasm': wasmBasePath + 'tfjs-backend-wasm-simd.wasm',
        'tfjs-backend-wasm-threaded-simd.wasm': wasmBasePath + 'tfjs-backend-wasm-threaded-simd.wasm'
      });
        
        await tf.setBackend('wasm');
        await tf.ready();
        if (isMountedRef.current) {
          setRuntime('wasm');
        }

      } catch (wasmError) {
        try {
          // Fallback to WebGL
          await tf.setBackend('webgl');
          await tf.ready();
          if (isMountedRef.current) {
            setRuntime('webgl');
          }

        } catch (webglError) {
          try {
            // Final fallback to CPU
            await tf.setBackend('cpu');
            await tf.ready();
            if (isMountedRef.current) {
              setRuntime('cpu');
            }

          } catch (cpuError) {
            console.error('❌ Runtime initialization failed');
          }
        }
      }
    };

    initializeBackend();
  }, []);

  // Log runtime changes
  useEffect(() => {
    // Runtime change logging is handled in switchRuntime function
  }, [runtime]);

  // Expose global functions for browser console access
  useEffect(() => {
    let intervalId = null;

    // Global function to check current runtime
    window.checkRuntime = () => {
      logRuntimeStatus();
      return {
        runtime,
        backend: getCurrentBackend(),
        label: getRuntimeLabel(runtime),
        isChanging: isChangingBackend,
        memory: tf.memory()
      };
    };

    // Global function to switch to GPU
    window.switchToGPU = () => {
      switchRuntime('webgl');
    };

    // Global function to switch to CPU
    window.switchToCPU = () => {
      switchRuntime('wasm');
    };

    // Global function to switch to WebAssembly CPU
    window.switchToWASM = () => {
      switchRuntime('wasm');
    };

    // Global functions for Model Performance system
    window.setAmazingPerformance = () => {
      console.log('🚀 Setting Amazing Performance (GPU/WebGL)');
      switchRuntime('webgl');
    };

    window.setNormalPerformance = () => {
      console.log('⚡ Setting Normal Performance (CPU/WebAssembly)');
      switchRuntime('wasm');
    };

    window.getPerformanceLevel = () => {
      const level = runtime === 'webgl' ? 'Amazing (GPU)' : 
                   runtime === 'wasm' ? 'Normal (CPU)' : 
                   'Unknown';

      return level;
    };

    // Global function to debug detection loops
    window.stopAllDetection = () => {
      
      stopAllDetection();
    };

    // Global function to force cleanup
    window.forceCleanup = () => {
      console.log('🧹 Forcing tensor cleanup');
      try {
        const before = tf.memory();
        tf.disposeVariables();
        const after = tf.memory();
        console.log(`Cleaned ${before.numTensors - after.numTensors} tensors`);
        console.log('Memory before:', before);
        console.log('Memory after:', after);
      } catch (error) {
        console.error('Error during forced cleanup:', error);
      }
    };

    // Performance monitoring (optional)
    if (typeof window !== 'undefined' && window.location?.hostname === 'localhost') {
      intervalId = setInterval(() => {
        const memory = tf.memory();
        if (memory.numTensors > 100) { // Warn if too many tensors
          console.warn(`⚠️ High tensor count: ${memory.numTensors} tensors in memory`);
        }
      }, 10000); // Check every 10 seconds
    }

    // Cleanup on unmount
    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
      
      // Remove global functions
      delete window.checkRuntime;
      delete window.switchToGPU;
      delete window.switchToCPU;
      delete window.switchToWASM;
      delete window.setAmazingPerformance;
      delete window.setNormalPerformance;
      delete window.getPerformanceLevel;
      delete window.stopAllDetection;
      delete window.forceCleanup;
    };
  }, [runtime, isChangingBackend]);

  const value = {
    runtime,
    isChangingBackend,
    switchRuntime,
    getCurrentBackend,
    getRuntimeLabel,
    logRuntimeStatus
  };

  return (
    <RuntimeContext.Provider value={value}>
      {children}
    </RuntimeContext.Provider>
  );
}; 