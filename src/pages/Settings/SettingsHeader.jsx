import React from "react";
import { X } from "lucide-react";
import { Link } from "react-router";

const SettingsHeader = ({ onClose }) => {
  return (
    <div className="relative w-full">
      <Link to="/camera">
        <button
          className="fixed p-1 sm:p-[2px] rounded-full focus:outline-none z-[9999] touch-manipulation transition-all duration-300 border-2"
          style={{
            top: `calc(1rem + env(safe-area-inset-top))`,
            right: `calc(1rem + env(safe-area-inset-right))`,
            backdropFilter: 'blur(20px)',
            background: 'rgba(255, 255, 255, 0.4)',
            borderColor: 'rgba(255, 255, 255, 0.5)',
            boxShadow: '0 8px 32px rgba(30, 58, 138, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.3)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.5)';
            e.currentTarget.style.boxShadow = '0 12px 40px rgba(30, 58, 138, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.4)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.4)';
            e.currentTarget.style.boxShadow = '0 8px 32px rgba(30, 58, 138, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.3)';
          }}
          onTouchStart={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.5)';
            e.currentTarget.style.boxShadow = '0 12px 40px rgba(30, 58, 138, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.4)';
          }}
          onTouchEnd={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.4)';
            e.currentTarget.style.boxShadow = '0 8px 32px rgba(30, 58, 138, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.3)';
          }}
          onClick={onClose}
          aria-label="Close"
        >
          <X className="w-8 h-8 sm:w-6 sm:h-6 text-gray-900 drop-shadow-sm" />
        </button>
      </Link>
    </div>
  );
};

export default SettingsHeader;
