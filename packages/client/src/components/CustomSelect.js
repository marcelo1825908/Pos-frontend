import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

const CustomSelect = ({ value, onChange, options, className = '', disabled = false, size = 'normal' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0, openUpward: false });
  const selectRef = useRef(null);
  const buttonRef = useRef(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      // Check if click is outside both the select container and the dropdown portal
      const isInsideSelect = selectRef.current && selectRef.current.contains(event.target);
      const isInsideDropdown = dropdownRef.current && dropdownRef.current.contains(event.target);
      
      // Only close if click is outside both
      if (!isInsideSelect && !isInsideDropdown) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      // Calculate position when opening
      if (buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const spaceBelow = viewportHeight - rect.bottom;
        const spaceAbove = rect.top;
        const estimatedDropdownHeight = Math.min(options.length * 50 + 20, 240); // Estimate dropdown height
        
        // If not enough space below but enough space above, open upward
        const openUpward = spaceBelow < estimatedDropdownHeight && spaceAbove > estimatedDropdownHeight;
        
        // Use fixed positioning - coordinates are relative to viewport
        setDropdownPosition({
          top: openUpward ? rect.top - estimatedDropdownHeight - 8 : rect.bottom + 8,
          left: rect.left,
          width: rect.width,
          openUpward
        });
      }
      
      // Use click event instead of mousedown to allow option clicks to fire first
      // Add a small delay to ensure dropdown is rendered
      const timeoutId = setTimeout(() => {
        document.addEventListener('click', handleClickOutside, true);
      }, 0);

      return () => {
        clearTimeout(timeoutId);
        document.removeEventListener('click', handleClickOutside, true);
      };
    }
  }, [isOpen]);

  useEffect(() => {
    const handleScroll = () => {
      if (isOpen && buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const spaceBelow = viewportHeight - rect.bottom;
        const spaceAbove = rect.top;
        const estimatedDropdownHeight = Math.min(options.length * 50 + 20, 240);
        
        // If not enough space below but enough space above, open upward
        const openUpward = spaceBelow < estimatedDropdownHeight && spaceAbove > estimatedDropdownHeight;
        
        // Use fixed positioning - coordinates are relative to viewport
        setDropdownPosition({
          top: openUpward ? rect.top - estimatedDropdownHeight - 8 : rect.bottom + 8,
          left: rect.left,
          width: rect.width,
          openUpward
        });
      }
    };

    if (isOpen) {
      // Listen to scroll events on window and all scrollable parents
      window.addEventListener('scroll', handleScroll, true);
      window.addEventListener('resize', handleScroll);
      
      // Find all scrollable parent elements and add scroll listeners
      let parent = buttonRef.current?.parentElement;
      const scrollableParents = [];
      while (parent && parent !== document.body) {
        const style = window.getComputedStyle(parent);
        if (style.overflow === 'auto' || style.overflow === 'scroll' || 
            style.overflowY === 'auto' || style.overflowY === 'scroll') {
          scrollableParents.push(parent);
          parent.addEventListener('scroll', handleScroll, true);
        }
        parent = parent.parentElement;
      }

      return () => {
        window.removeEventListener('scroll', handleScroll, true);
        window.removeEventListener('resize', handleScroll);
        // Remove listeners from all scrollable parents
        scrollableParents.forEach(parent => {
          parent.removeEventListener('scroll', handleScroll, true);
        });
      };
    }
  }, [isOpen]);

  const selectedOption = options.find(opt => opt.value === value) || options[0];

  const handleSelect = (optionValue) => {
    onChange({ target: { value: optionValue } });
    setIsOpen(false);
  };

  // Size-based styling
  const sizeClasses = {
    normal: 'pr-4 py-3 sm:py-4 text-lg sm:text-xl',
    large: 'px-6 pr-4 py-5 text-3xl'
  };

  // Max height based on size - ensure all options are visible
  const maxHeightClass = size === 'large' ? 'max-h-96' : 'max-h-80';

  // Calculate available space for dropdown
  const getMaxHeight = () => {
    if (!buttonRef.current) return 320;
    const rect = buttonRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    if (dropdownPosition.openUpward) {
      return Math.min(rect.top - 8, 400);
    } else {
      return Math.min(viewportHeight - rect.bottom - 8, 400);
    }
  };

  const dropdownContent = isOpen && (
    <div
      ref={dropdownRef}
      className="fixed z-[9999] bg-pos-bg-primary border-2 border-pos-border-primary rounded-xl shadow-2xl overflow-hidden"
      style={{
        top: `${dropdownPosition.top}px`,
        left: `${dropdownPosition.left}px`,
        width: `${dropdownPosition.width}px`
      }}
    >
      <div className="overflow-y-auto" style={{ maxHeight: `${getMaxHeight()}px` }}>
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleSelect(option.value);
              }}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              className={`w-full text-left ${size === 'large' ? 'px-6 py-4 text-2xl' : 'px-4 py-3 text-lg sm:text-xl'} font-medium transition-all duration-150 ${
                isSelected
                  ? 'bg-pos-interactive text-white'
                  : 'text-pos-text-primary hover:bg-pos-bg-secondary'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate whitespace-nowrap overflow-hidden flex-1">{option.label || option.value}</span>
                {isSelected && (
                  <svg className={`${size === 'large' ? 'w-6 h-6' : 'w-5 h-5'} flex-shrink-0`} fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  // Extract custom classes from className prop
  const hasCustomBg = className.includes('bg-pos-bg-primary');
  const hasCustomBorder = className.includes('border-pos-border-secondary');
  
  return (
    <div className="relative" ref={selectRef}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={`w-full ${sizeClasses[size]} ${hasCustomBg ? 'bg-pos-bg-primary' : 'bg-pos-bg-primary'} ${hasCustomBorder ? 'border-pos-border-secondary' : 'border-2 border-pos-border-primary'} rounded-xl text-pos-text-primary font-medium cursor-pointer focus:outline-none focus:border-pos-interactive-hover transition-all duration-200 hover:border-pos-interactive-hover flex items-center min-w-0 ${
          disabled ? 'opacity-50 cursor-not-allowed' : ''
        } ${className}`}
      >
        <span className="flex-1 pl-4 truncate text-left whitespace-nowrap overflow-hidden min-w-0">{selectedOption?.label || selectedOption?.value || 'Select...'}</span>
        <svg
          className={`${size === 'large' ? 'w-6 h-6' : 'w-5 h-5'} text-pos-text-secondary transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          style={{ marginLeft: '15px' }}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && createPortal(dropdownContent, document.body)}
    </div>
  );
};

export default CustomSelect;

