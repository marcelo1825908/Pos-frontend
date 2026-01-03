import { useState, useEffect, useRef } from 'react';
import ApiService from '../../services/api';
import Toast from '../Toast';
import CustomSelect from '../CustomSelect';
import Skeleton from '../Skeleton';
import VirtualKeyboard from '../VirtualKeyboard';

const SettingsManager = () => {
  const [rentalCharge, setRentalCharge] = useState(null);
  const [memberFee, setMemberFee] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingRentalCharge, setEditingRentalCharge] = useState(false);
  const [editingMemberFee, setEditingMemberFee] = useState(false);
  const [showRentalModal, setShowRentalModal] = useState(false);
  const [showMemberFeeModal, setShowMemberFeeModal] = useState(false);
  const [showCashmaticModal, setShowCashmaticModal] = useState(false);
  const [showPayworldModal, setShowPayworldModal] = useState(false);
  const [formData, setFormData] = useState({
    rentalCharge: '',
    memberFee: ''
  });
  const [errors, setErrors] = useState({});
  const [cashmaticTerminal, setCashmaticTerminal] = useState(null);
  const [payworldTerminal, setPayworldTerminal] = useState(null);
  const [terminalsError, setTerminalsError] = useState(null);
  const [terminalFormData, setTerminalFormData] = useState({
    name: '',
    connectionType: 'tcp',
    ip: '',
    port: '',
    gateway: '',
    posId: '',
    currencyCode: 'EUR',
    host: '',
    username: '',
    password: '',
    url: '',
    enabled: true
  });
  const [terminalErrors, setTerminalErrors] = useState({});
  const [editingTerminalType, setEditingTerminalType] = useState(null); // 'cashmatic' or 'payworld'
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  
  // Virtual Keyboard States
  const [activeField, setActiveField] = useState(null);
  const [keyboardPosition, setKeyboardPosition] = useState({ top: 0, left: 0, width: 0 });
  const rentalChargeInputRef = useRef(null);
  const memberFeeInputRef = useRef(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  // Update keyboard position on scroll/resize
  useEffect(() => {
    if (!activeField) return;

    let inputRef;
    if (activeField === 'rentalCharge') {
      inputRef = rentalChargeInputRef;
    } else if (activeField === 'memberFee') {
      inputRef = memberFeeInputRef;
    }
    
    if (!inputRef?.current) return;

    const updatePosition = () => {
      const input = inputRef.current;
      if (input) {
        const rect = input.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const viewportWidth = window.innerWidth;
        const keyboardHeight = 400; // Approximate full keyboard height
        
        // Check if keyboard would go off-screen at bottom
        let top = rect.bottom + 8;
        if (top + keyboardHeight > viewportHeight) {
          // Position above input if not enough space below
          top = rect.top - keyboardHeight - 8;
          if (top < 8) {
            // If still off-screen, position at bottom of viewport
            top = viewportHeight - keyboardHeight - 8;
          }
        }
        
        // Ensure keyboard doesn't go off-screen horizontally
        let left = rect.left;
        const keyboardWidth = Math.max(rect.width, 800);
        if (left + keyboardWidth > viewportWidth) {
          left = viewportWidth - keyboardWidth - 8;
        }
        if (left < 8) {
          left = 8;
        }

        setKeyboardPosition({
          top,
          left,
          width: keyboardWidth
        });
      }
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);

    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [activeField]);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      
      // Fetch terminals separately with better error handling
      let terminals = [];
      setTerminalsError(null);
      try {
        const terminalsResponse = await ApiService.getPaymentTerminals();
        console.log('Terminals API response:', terminalsResponse);
        
        // Handle different response formats
        if (Array.isArray(terminalsResponse)) {
          terminals = terminalsResponse;
        } else if (terminalsResponse && terminalsResponse.data) {
          terminals = Array.isArray(terminalsResponse.data) ? terminalsResponse.data : [terminalsResponse.data];
        } else if (terminalsResponse && Array.isArray(terminalsResponse)) {
          terminals = terminalsResponse;
        }
        
        console.log('Parsed terminals:', terminals);
        console.log('Terminal count:', terminals.length);
      } catch (terminalError) {
        console.error('Error fetching payment terminals:', terminalError);
        setTerminalsError(terminalError.message || 'Failed to load terminal information');
        // Don't block other settings from loading
      }

      // Fetch other settings
      const [rentalResponse, memberFeeResponse] = await Promise.all([
        ApiService.getRentalCharges(),
        ApiService.getMemberFees()
      ]);

      console.log('📥 Raw Rental response:', JSON.stringify(rentalResponse, null, 2));
      console.log('📥 Raw Member fee response:', JSON.stringify(memberFeeResponse, null, 2));

      // Handle different response formats - could be array directly or { data: [...] }
      let rentalCharges = [];
      if (Array.isArray(rentalResponse)) {
        rentalCharges = rentalResponse;
      } else if (rentalResponse && rentalResponse.data) {
        rentalCharges = Array.isArray(rentalResponse.data) ? rentalResponse.data : [rentalResponse.data];
      } else if (rentalResponse && typeof rentalResponse === 'object') {
        // Try to extract any array from the response
        rentalCharges = Object.values(rentalResponse).find(val => Array.isArray(val)) || [];
      }

      let memberFees = [];
      if (Array.isArray(memberFeeResponse)) {
        memberFees = memberFeeResponse;
      } else if (memberFeeResponse && memberFeeResponse.data) {
        memberFees = Array.isArray(memberFeeResponse.data) ? memberFeeResponse.data : [memberFeeResponse.data];
      } else if (memberFeeResponse && typeof memberFeeResponse === 'object') {
        // Try to extract any array from the response
        memberFees = Object.values(memberFeeResponse).find(val => Array.isArray(val)) || [];
      }

      console.log('✅ Parsed rental charges:', rentalCharges);
      console.log('✅ Parsed member fees:', memberFees);

      // Get the first/latest entry (assuming single setting)
      if (rentalCharges.length > 0) {
        const charge = rentalCharges[0];
        setRentalCharge(charge);
        // Ensure we convert to string for the input field, handle 0 values
        // Check multiple possible column names (rental_charge, charge_amount, etc.)
        const rawChargeValue = charge.rental_charge !== undefined ? charge.rental_charge 
          : charge.charge_amount !== undefined ? charge.charge_amount
          : null;
        
        let chargeValue = '';
        if (rawChargeValue != null && rawChargeValue !== undefined) {
          // Convert to number first to handle string numbers, then format
          const numValue = typeof rawChargeValue === 'string' 
            ? parseFloat(rawChargeValue) 
            : rawChargeValue;
          chargeValue = isNaN(numValue) ? '' : String(numValue);
        }
        setFormData(prev => {
          console.log('🔄 Updating formData.rentalCharge from', prev.rentalCharge, 'to', chargeValue);
          return { ...prev, rentalCharge: chargeValue };
        });
        console.log('✅ Set rental charge:', charge, 'raw value:', charge.rental_charge, 'parsed value:', chargeValue, 'type:', typeof charge.rental_charge);
      } else {
        // Reset if no charge found
        setRentalCharge(null);
        setFormData(prev => ({ ...prev, rentalCharge: '' }));
        console.log('⚠️ No rental charge found in response');
      }

      if (memberFees.length > 0) {
        const fee = memberFees[0];
        setMemberFee(fee);
        // Ensure we convert to string for the input field, handle 0 values
        // Check multiple possible column names (member_fee, fee_amount, etc.)
        const rawFeeValue = fee.member_fee !== undefined ? fee.member_fee
          : fee.fee_amount !== undefined ? fee.fee_amount
          : null;
        
        let feeValue = '';
        if (rawFeeValue != null && rawFeeValue !== undefined) {
          // Convert to number first to handle string numbers, then format
          const numValue = typeof rawFeeValue === 'string' 
            ? parseFloat(rawFeeValue) 
            : rawFeeValue;
          feeValue = isNaN(numValue) ? '' : String(numValue);
        }
        setFormData(prev => {
          console.log('🔄 Updating formData.memberFee from', prev.memberFee, 'to', feeValue);
          return { ...prev, memberFee: feeValue };
        });
        console.log('✅ Set member fee:', fee, 'raw value:', fee.member_fee, 'parsed value:', feeValue, 'type:', typeof fee.member_fee);
      } else {
        // Reset if no fee found
        setMemberFee(null);
        setFormData(prev => ({ ...prev, memberFee: '' }));
        console.log('⚠️ No member fee found in response');
      }

      // Find Cashmatic and Payworld terminals
      console.log('Searching for terminals. Available types:', terminals.map(t => t.type));
      const cashmatic = terminals.find(t => t.type === 'cashmatic');
      const payworld = terminals.find(t => t.type === 'payworld' || t.type === 'bancontact' || t.type === 'payword');
      
      console.log('Found Cashmatic terminal:', cashmatic);
      console.log('Found Payworld terminal:', payworld);
      
      setCashmaticTerminal(cashmatic || null);
      setPayworldTerminal(payworld || null);
    } catch (error) {
      console.error('Error fetching settings:', error);
      alert('Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    // Only allow numbers and decimal point
    const numericValue = value.replace(/[^\d.]/g, '');
    setFormData(prev => ({ ...prev, [name]: numericValue }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handleInputFocus = (fieldName, event) => {
    setActiveField(fieldName);
    // Calculate position for keyboard modal
    if (event && event.target) {
      const rect = event.target.getBoundingClientRect();
      setKeyboardPosition({
        top: rect.bottom + 8,
        left: rect.left,
        width: rect.width
      });
    }
  };

  const handleInputBlur = () => {
    // Delay to allow keyboard clicks to register
    setTimeout(() => {
      setActiveField(null);
    }, 200);
  };

  const handleKeypadInput = (key) => {
    if (activeField === 'rentalCharge') {
      const currentValue = formData.rentalCharge || '';
      // Only allow numbers and decimal point
      if (/[\d.]/.test(key)) {
        // Prevent multiple decimal points
        if (key === '.' && currentValue.includes('.')) {
          return;
        }
        setFormData(prev => ({ ...prev, rentalCharge: currentValue + key }));
      }
    } else if (activeField === 'memberFee') {
      const currentValue = formData.memberFee || '';
      // Only allow numbers and decimal point
      if (/[\d.]/.test(key)) {
        // Prevent multiple decimal points
        if (key === '.' && currentValue.includes('.')) {
          return;
        }
        setFormData(prev => ({ ...prev, memberFee: currentValue + key }));
      }
    }
  };

  const handleKeypadBackspace = () => {
    if (activeField === 'rentalCharge') {
      setFormData(prev => ({ ...prev, rentalCharge: (prev.rentalCharge || '').slice(0, -1) }));
    } else if (activeField === 'memberFee') {
      setFormData(prev => ({ ...prev, memberFee: (prev.memberFee || '').slice(0, -1) }));
    }
  };

  const handleKeypadClear = () => {
    if (activeField === 'rentalCharge') {
      setFormData(prev => ({ ...prev, rentalCharge: '' }));
    } else if (activeField === 'memberFee') {
      setFormData(prev => ({ ...prev, memberFee: '' }));
    }
  };

  const handleKeypadChange = (value) => {
    // Only allow numbers and decimal point
    const numericValue = value.replace(/[^\d.]/g, '');
    if (activeField === 'rentalCharge') {
      setFormData(prev => ({ ...prev, rentalCharge: numericValue }));
    } else if (activeField === 'memberFee') {
      setFormData(prev => ({ ...prev, memberFee: numericValue }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (formData.rentalCharge && (isNaN(formData.rentalCharge) || parseFloat(formData.rentalCharge) < 0)) {
      newErrors.rentalCharge = 'Rental charge must be a valid positive number';
    }
    
    if (formData.memberFee && (isNaN(formData.memberFee) || parseFloat(formData.memberFee) < 0)) {
      newErrors.memberFee = 'Member fee must be a valid positive number';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleEditRentalCharge = () => {
    setEditingRentalCharge(true);
  };

  const handleCancelEditRentalCharge = () => {
    // Reset form data to current rental charge value
    if (rentalCharge && rentalCharge.rental_charge != null) {
      setFormData(prev => ({ ...prev, rentalCharge: String(rentalCharge.rental_charge) }));
    }
    setEditingRentalCharge(false);
    setErrors(prev => ({ ...prev, rentalCharge: '' }));
  };

  const handleSaveRentalChargeClick = () => {
    // Check if value is empty or invalid
    const chargeValue = formData.rentalCharge?.trim();
    if (!chargeValue || chargeValue === '') {
      setToast({ show: true, message: 'Please enter a rental charge', type: 'error' });
      return;
    }
    const numValue = parseFloat(chargeValue);
    if (isNaN(numValue) || numValue < 0) {
      setToast({ show: true, message: 'Rental charge must be a valid positive number', type: 'error' });
      return;
    }
    if (!validateForm()) return;
    setShowRentalModal(true);
  };

  const handleSaveRentalCharge = async () => {
    try {
      setSaving(true);
      setShowRentalModal(false);
      
      const chargeValue = formData.rentalCharge?.trim();
      if (!chargeValue || chargeValue === '') {
        setToast({ show: true, message: 'Please enter a rental charge', type: 'error' });
        setSaving(false);
        return;
      }
      
      const rentalChargeValue = parseFloat(chargeValue);
      if (isNaN(rentalChargeValue) || rentalChargeValue < 0) {
        setToast({ show: true, message: 'Rental charge must be a valid positive number', type: 'error' });
        setSaving(false);
        return;
      }

      console.log('Saving rental charge:', { rentalCharge, value: rentalChargeValue });

      if (rentalCharge && rentalCharge.id) {
        // Update existing
        const response = await ApiService.updateRentalCharge(rentalCharge.id, { rental_charge: rentalChargeValue });
        console.log('Update rental charge response:', response);
        setToast({ show: true, message: 'Rental charge updated successfully', type: 'success' });
      } else {
        // Create new
        const response = await ApiService.createRentalCharge({ rental_charge: rentalChargeValue });
        console.log('Create rental charge response:', response);
        setToast({ show: true, message: 'Rental charge created successfully', type: 'success' });
      }
      
      // Small delay to ensure backend has processed the save
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Refresh settings after save
      await fetchSettings();
      
      // Exit edit mode after successful save
      setEditingRentalCharge(false);
    } catch (error) {
      console.error('Error saving rental charge:', error);
      setToast({ show: true, message: error.message || 'Failed to save rental charge', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleEditMemberFee = () => {
    setEditingMemberFee(true);
  };

  const handleCancelEditMemberFee = () => {
    // Reset form data to current member fee value
    if (memberFee && memberFee.member_fee != null) {
      setFormData(prev => ({ ...prev, memberFee: String(memberFee.member_fee) }));
    }
    setEditingMemberFee(false);
    setErrors(prev => ({ ...prev, memberFee: '' }));
  };

  const handleSaveMemberFeeClick = () => {
    // Check if value is empty or invalid
    const feeValue = formData.memberFee?.trim();
    if (!feeValue || feeValue === '') {
      setToast({ show: true, message: 'Please enter a member fee', type: 'error' });
      return;
    }
    const numValue = parseFloat(feeValue);
    if (isNaN(numValue) || numValue < 0) {
      setToast({ show: true, message: 'Member fee must be a valid positive number', type: 'error' });
      return;
    }
    if (!validateForm()) return;
    setShowMemberFeeModal(true);
  };

  const handleSaveMemberFee = async () => {
    try {
      setSaving(true);
      setShowMemberFeeModal(false);
      
      const feeValue = formData.memberFee?.trim();
      if (!feeValue || feeValue === '') {
        setToast({ show: true, message: 'Please enter a member fee', type: 'error' });
        setSaving(false);
        return;
      }
      
      const memberFeeValue = parseFloat(feeValue);
      if (isNaN(memberFeeValue) || memberFeeValue < 0) {
        setToast({ show: true, message: 'Member fee must be a valid positive number', type: 'error' });
        setSaving(false);
        return;
      }

      console.log('Saving member fee:', { memberFee, value: memberFeeValue });

      if (memberFee && memberFee.id) {
        // Update existing
        const response = await ApiService.updateMemberFee(memberFee.id, { member_fee: memberFeeValue });
        console.log('Update member fee response:', response);
        setToast({ show: true, message: 'Member fee updated successfully', type: 'success' });
      } else {
        // Create new
        const response = await ApiService.createMemberFee({ member_fee: memberFeeValue });
        console.log('Create member fee response:', response);
        setToast({ show: true, message: 'Member fee created successfully', type: 'success' });
      }
      
      // Small delay to ensure backend has processed the save
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Refresh settings after save
      await fetchSettings();
      
      // Exit edit mode after successful save
      setEditingMemberFee(false);
    } catch (error) {
      console.error('Error saving member fee:', error);
      setToast({ show: true, message: error.message || 'Failed to save member fee', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleOpenTerminalModal = (type) => {
    setEditingTerminalType(type);
    const terminal = type === 'cashmatic' ? cashmaticTerminal : payworldTerminal;
    
    if (terminal) {
      // Parse existing connection_string
      try {
        let config = terminal.connection_string;
        console.log('Loading terminal config. Raw connection_string:', config, 'Type:', typeof config);
        
        if (typeof config === 'string') {
          try {
            config = JSON.parse(config);
            console.log('Parsed JSON config:', config);
          } catch (e) {
            // If not JSON, try to parse TCP format
            if (config && config.startsWith('tcp://')) {
              const match = config.match(/tcp:\/\/([^:]+):?(\d+)?/);
              if (match) {
                config = { ip: match[1], port: match[2] || '' };
                console.log('Parsed TCP format config:', config);
              } else {
                config = {};
              }
            } else {
              config = {};
            }
          }
        } else if (config && typeof config === 'object') {
          // Already an object, use as is but ensure it's a plain object
          // Handle case where it might be a nested object or have different structure
          if (config.data && typeof config.data === 'object') {
            config = config.data;
            console.log('Extracted nested config.data:', config);
          } else {
            console.log('Config is already an object:', config);
          }
        } else {
          config = {};
        }
        
        // Ensure config is a plain object (not null, not array)
        if (!config || typeof config !== 'object' || Array.isArray(config)) {
          console.warn('Invalid config format, resetting to empty object');
          config = {};
        }
        
        // Normalize connection_type value
        let normalizedConnectionType = (terminal.connection_type || 'tcp').trim().toLowerCase();
        // Handle variations like 'tcp/ip', 'tcp_ip', 'tcp_ip', etc.
        if (normalizedConnectionType.includes('tcp')) {
          normalizedConnectionType = 'tcp';
        } else if (normalizedConnectionType.includes('api')) {
          normalizedConnectionType = 'api';
        } else {
          // Default to 'tcp' if unrecognized
          normalizedConnectionType = 'tcp';
        }
        
        console.log('Original connection_type:', terminal.connection_type);
        console.log('Normalized connectionType:', normalizedConnectionType);
        
        // Helper function to get config value with multiple possible keys (case-insensitive)
        const getConfigValue = (...keys) => {
          for (const key of keys) {
            // Try exact match first
            if (config[key] !== undefined && config[key] !== null && config[key] !== '') {
              return String(config[key]).trim();
            }
            // Try case-insensitive match
            const lowerKey = key.toLowerCase();
            for (const configKey in config) {
              if (configKey.toLowerCase() === lowerKey && config[configKey] !== undefined && config[configKey] !== null && config[configKey] !== '') {
                return String(config[configKey]).trim();
              }
            }
          }
          return '';
        };
        
        // Ensure we extract all fields properly, trimming whitespace and handling different field name variations
        const formData = {
          name: (terminal.name || '').trim(),
          connectionType: normalizedConnectionType,
          ip: getConfigValue('ip', 'ipAddress', 'ip_address', 'IP', 'IPAddress'),
          port: getConfigValue('port', 'Port', 'PORT'),
          gateway: getConfigValue('gateway', 'Gateway', 'GATEWAY'),
          posId: getConfigValue('posId', 'pos_id', 'POSId', 'POS_ID') || getConfigValue('gateway', 'Gateway'),
          currencyCode: getConfigValue('currencyCode', 'currency_code', 'CurrencyCode', 'CURRENCY_CODE') || 'EUR',
          host: getConfigValue('host', 'Host', 'HOST'),
          username: getConfigValue('username', 'userName', 'user_name', 'Username', 'USERNAME'),
          password: getConfigValue('password', 'Password', 'PASSWORD'),
          url: getConfigValue('url', 'URL', 'Url', 'apiUrl', 'api_url'),
          enabled: terminal.enabled === 1
        };
        
        console.log('Raw config object:', config);
        console.log('Setting terminal form data:', formData);
        console.log('Connection type check:', formData.connectionType === 'tcp');
        setTerminalFormData(formData);
      } catch (e) {
        console.error('Error parsing terminal config:', e, 'Terminal:', terminal);
        // Normalize connection_type value even in error case
        let normalizedConnectionType = (terminal.connection_type || 'tcp').trim().toLowerCase();
        if (normalizedConnectionType.includes('tcp')) {
          normalizedConnectionType = 'tcp';
        } else if (normalizedConnectionType.includes('api')) {
          normalizedConnectionType = 'api';
        } else {
          normalizedConnectionType = 'tcp';
        }
        
        setTerminalFormData({
          name: (terminal.name || '').trim(),
          connectionType: normalizedConnectionType,
          ip: '',
          port: '',
          gateway: '',
          posId: '',
          currencyCode: 'EUR',
          host: '',
          username: '',
          password: '',
          url: '',
          enabled: terminal.enabled === 1
        });
      }
    } else {
      // New terminal - set defaults
      setTerminalFormData({
        name: type === 'cashmatic' ? 'Cashmatic Terminal' : 'Payworld Terminal',
        connectionType: 'tcp',
        ip: '',
        port: type === 'payworld' ? '9100' : '',
        gateway: '',
        posId: '',
        currencyCode: 'EUR',
        host: '',
        username: '',
        password: '',
        url: '',
        enabled: true
      });
    }
    
    setTerminalErrors({});
    if (type === 'cashmatic') {
      setShowCashmaticModal(true);
    } else {
      setShowPayworldModal(true);
    }
  };

  const handleTerminalInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setTerminalFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if (terminalErrors[name]) {
      setTerminalErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateTerminalForm = () => {
    const newErrors = {};
    
    if (!terminalFormData.name.trim()) {
      newErrors.name = 'Name is required';
    }
    
    if (terminalFormData.connectionType === 'tcp') {
      if (!terminalFormData.ip.trim()) {
        newErrors.ip = 'IP address is required';
      } else if (!/^[\d\.]+$/.test(terminalFormData.ip.trim())) {
        newErrors.ip = 'Invalid IP address format';
      }
      if (!terminalFormData.port.trim()) {
        newErrors.port = 'Port is required';
      } else if (!/^\d+$/.test(terminalFormData.port.trim())) {
        newErrors.port = 'Port must be a number';
      }
    } else if (terminalFormData.connectionType === 'api') {
      if (!terminalFormData.url.trim()) {
        newErrors.url = 'URL is required';
      } else if (!/^https?:\/\/.+/.test(terminalFormData.url.trim())) {
        newErrors.url = 'Invalid URL format (must start with http:// or https://)';
      }
    }
    
    setTerminalErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const buildConnectionString = () => {
    if (editingTerminalType === 'cashmatic') {
      // Cashmatic uses JSON format
      const config = {};
      if (terminalFormData.connectionType === 'tcp') {
        // Always include IP and port (required fields for TCP)
        config.ip = (terminalFormData.ip || '').trim();
        config.port = (terminalFormData.port || '').trim();
        // Optional fields
        if (terminalFormData.username && terminalFormData.username.trim()) {
          config.username = terminalFormData.username.trim();
        }
        if (terminalFormData.password && terminalFormData.password.trim()) {
          config.password = terminalFormData.password.trim();
        }
      } else if (terminalFormData.connectionType === 'api') {
        if (terminalFormData.url && terminalFormData.url.trim()) {
          config.url = terminalFormData.url.trim();
        }
      }
      return JSON.stringify(config);
    } else if (editingTerminalType === 'payworld') {
      // Payworld uses JSON format with posId
      const config = {};
      if (terminalFormData.connectionType === 'tcp') {
        // Always include IP and port (required fields for TCP)
        config.ip = (terminalFormData.ip || '').trim();
        config.port = (terminalFormData.port || '').trim();
        // Optional fields
        if (terminalFormData.gateway && terminalFormData.gateway.trim()) {
          config.gateway = terminalFormData.gateway.trim();
        }
        if (terminalFormData.posId && terminalFormData.posId.trim()) {
          config.posId = terminalFormData.posId.trim();
        }
        if (terminalFormData.host && terminalFormData.host.trim()) {
          config.host = terminalFormData.host.trim();
        }
        config.currencyCode = terminalFormData.currencyCode || 'EUR';
      } else if (terminalFormData.connectionType === 'api') {
        if (terminalFormData.url && terminalFormData.url.trim()) {
          config.url = terminalFormData.url.trim();
        }
        if (terminalFormData.host && terminalFormData.host.trim()) {
          config.host = terminalFormData.host.trim();
        }
        config.currencyCode = terminalFormData.currencyCode || 'EUR';
      }
      return JSON.stringify(config);
    }
    return '';
  };

  const handleSaveTerminal = async () => {
    if (!validateTerminalForm()) return;
    
    try {
      setSaving(true);
      const connectionString = buildConnectionString();
      
      console.log('Saving terminal. Form data:', terminalFormData);
      console.log('Built connection string:', connectionString);
      
      // Parse and verify the connection string
      try {
        const parsedConfig = JSON.parse(connectionString);
        console.log('Parsed connection config:', parsedConfig);
        console.log('IP address in config:', parsedConfig.ip);
        console.log('Port in config:', parsedConfig.port);
      } catch (e) {
        console.warn('Could not parse connection string for verification:', e);
      }
      
      const terminalData = {
        name: terminalFormData.name.trim(),
        type: editingTerminalType,
        connection_type: terminalFormData.connectionType,
        connection_string: connectionString,
        enabled: terminalFormData.enabled ? 1 : 0
      };
      
      console.log('Sending terminal data to API:', terminalData);
      
      const terminal = editingTerminalType === 'cashmatic' ? cashmaticTerminal : payworldTerminal;
      
      if (terminal && terminal.id) {
        // Update existing
        console.log('Updating terminal with ID:', terminal.id);
        await ApiService.updatePaymentTerminal(terminal.id, terminalData);
        setToast({ show: true, message: `${editingTerminalType === 'cashmatic' ? 'Cashmatic' : 'Payworld'} terminal updated successfully`, type: 'success' });
      } else {
        // Create new
        console.log('Creating new terminal');
        await ApiService.createPaymentTerminal(terminalData);
        setToast({ show: true, message: `${editingTerminalType === 'cashmatic' ? 'Cashmatic' : 'Payworld'} terminal created successfully`, type: 'success' });
      }
      
      if (editingTerminalType === 'cashmatic') {
        setShowCashmaticModal(false);
      } else {
        setShowPayworldModal(false);
      }
      
      setEditingTerminalType(null);
      fetchSettings();
    } catch (error) {
      console.error('Error saving terminal:', error);
      setToast({ show: true, message: error.message || 'Failed to save terminal', type: 'error' });
    } finally {
      setSaving(false);
    }
  };


  return (
    <div className="space-y-6">
      <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-pos-text-primary">Settings & Pricing</h2>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Rental Charge Skeleton */}
          <div className="bg-pos-bg-secondary rounded-xl p-4 sm:p-6">
            <Skeleton variant="heading" width="40%" className="mb-4" />
            <Skeleton variant="text" width="80%" className="mb-6" />
            <div className="space-y-4 sm:space-y-6">
              <div>
                <Skeleton variant="text" width="50%" className="mb-2" />
                <div className="flex gap-2 sm:gap-3">
                  <Skeleton variant="button" width="100%" height="56px" />
                  <Skeleton variant="button" width="60px" height="56px" />
                </div>
              </div>
              <Skeleton variant="button" width="100%" height="56px" />
            </div>
          </div>
          {/* Member Fee Skeleton */}
          <div className="bg-pos-bg-secondary rounded-xl p-4 sm:p-6">
            <Skeleton variant="heading" width="40%" className="mb-4" />
            <Skeleton variant="text" width="80%" className="mb-6" />
            <div className="space-y-4 sm:space-y-6">
              <div>
                <Skeleton variant="text" width="50%" className="mb-2" />
                <div className="flex gap-2 sm:gap-3">
                  <Skeleton variant="button" width="100%" height="56px" />
                  <Skeleton variant="button" width="60px" height="56px" />
                </div>
              </div>
              <Skeleton variant="button" width="100%" height="56px" />
            </div>
          </div>
          {/* Cashmatic Terminal Skeleton */}
          <div className="bg-pos-bg-secondary rounded-xl p-4 sm:p-6">
            <Skeleton variant="heading" width="50%" className="mb-4" />
            <Skeleton variant="text" width="70%" className="mb-6" />
            <div className="space-y-4">
              <Skeleton variant="text" width="60%" className="mb-2" />
              <Skeleton variant="button" width="100%" height="56px" />
            </div>
          </div>
          {/* Payworld Terminal Skeleton */}
          <div className="bg-pos-bg-secondary rounded-xl p-4 sm:p-6">
            <Skeleton variant="heading" width="50%" className="mb-4" />
            <Skeleton variant="text" width="70%" className="mb-6" />
            <div className="space-y-4">
              <Skeleton variant="text" width="60%" className="mb-2" />
              <Skeleton variant="button" width="100%" height="56px" />
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Rental Charge */}
          <div className="bg-pos-bg-secondary rounded-xl p-4 sm:p-6">
            <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold text-pos-text-primary mb-4">Rental Charge</h3>
            <p className="text-base sm:text-lg text-pos-text-secondary mb-6">
              Set the daily rental charge for space/kitchen rentals
            </p>

            <div className="space-y-4 sm:space-y-6">
              <div>
                <label className="block text-lg sm:text-xl font-bold text-pos-text-primary mb-2 sm:mb-3">
                  Daily Rental Charge (€)
                </label>
                <div className="flex gap-2 sm:gap-3">
                  <input
                    ref={rentalChargeInputRef}
                    type="text"
                    name="rentalCharge"
                    value={formData.rentalCharge || ''}
                    onChange={handleInputChange}
                    onFocus={(e) => editingRentalCharge && handleInputFocus('rentalCharge', e)}
                    onBlur={handleInputBlur}
                    disabled={!editingRentalCharge}
                    placeholder="0.00"
                    className={`flex-1 px-4 py-2 sm:px-6 sm:py-2 bg-pos-bg-primary border-2 rounded-xl text-lg sm:text-xl text-pos-text-primary focus:outline-none ${
                      !editingRentalCharge
                        ? 'opacity-60 cursor-not-allowed'
                        : ''
                    } ${
                      errors.rentalCharge 
                        ? 'border-red-500' 
                        : 'border-pos-border-secondary focus:border-pos-interactive-primary'
                    }`}
                  />
                  <span className="px-4 py-3 sm:px-6 sm:py-4 bg-pos-bg-tertiary text-pos-text-primary rounded-xl flex items-center text-lg sm:text-xl font-bold">
                    €
                  </span>
                </div>
                {errors.rentalCharge && (
                  <p className="text-red-500 text-base sm:text-lg mt-2 font-medium">{errors.rentalCharge}</p>
                )}
              </div>

              <div className="flex gap-3">
                {!editingRentalCharge ? (
                  <button
                    onClick={handleEditRentalCharge}
                    className="flex-1 px-6 py-3 sm:px-8 sm:py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-bold text-lg sm:text-xl"
                  >
                    Edit
                  </button>
                ) : (
                  <>
                    <button
                      onClick={handleCancelEditRentalCharge}
                      disabled={saving}
                      className="flex-1 px-6 py-3 sm:px-8 sm:py-3 bg-gray-600 text-white rounded-xl hover:bg-gray-700 transition-colors font-bold text-lg sm:text-xl disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveRentalChargeClick}
                      disabled={saving}
                      className="flex-1 px-6 py-3 sm:px-8 sm:py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors font-bold text-lg sm:text-xl disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {saving ? 'Saving...' : 'Save'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Member Fee */}
          <div className="bg-pos-bg-secondary rounded-xl p-4 sm:p-6">
            <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold text-pos-text-primary mb-4">Member Fee</h3>
            <p className="text-base sm:text-lg text-pos-text-secondary mb-6">
              Set the membership fee amount
            </p>

            <div className="space-y-4 sm:space-y-6">
              <div>
                <label className="block text-lg sm:text-xl font-bold text-pos-text-primary mb-2 sm:mb-3">
                  Member Fee (€)
                </label>
                <div className="flex gap-2 sm:gap-3">
                  <input
                    ref={memberFeeInputRef}
                    type="text"
                    name="memberFee"
                    value={formData.memberFee !== undefined && formData.memberFee !== null ? formData.memberFee : ''}
                    onChange={handleInputChange}
                    onFocus={(e) => editingMemberFee && handleInputFocus('memberFee', e)}
                    onBlur={handleInputBlur}
                    disabled={!editingMemberFee}
                    placeholder="0.00"
                    className={`flex-1 px-4 py-2 sm:px-6 sm:py-2 bg-pos-bg-primary border-2 rounded-xl text-lg sm:text-xl text-pos-text-primary focus:outline-none ${
                      !editingMemberFee
                        ? 'opacity-60 cursor-not-allowed'
                        : ''
                    } ${
                      errors.memberFee 
                        ? 'border-red-500' 
                        : 'border-pos-border-secondary focus:border-pos-interactive-primary'
                    }`}
                  />
                  <span className="px-4 py-3 sm:px-6 sm:py-4 bg-pos-bg-tertiary text-pos-text-primary rounded-xl flex items-center text-lg sm:text-xl font-bold">
                    €
                  </span>
                </div>
                {errors.memberFee && (
                  <p className="text-red-500 text-base sm:text-lg mt-2 font-medium">{errors.memberFee}</p>
                )}
              </div>

              <div className="flex gap-3">
                {!editingMemberFee ? (
                  <button
                    onClick={handleEditMemberFee}
                    className="flex-1 px-6 py-3 sm:px-8 sm:py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-bold text-lg sm:text-xl"
                  >
                    Edit
                  </button>
                ) : (
                  <>
                    <button
                      onClick={handleCancelEditMemberFee}
                      disabled={saving}
                      className="flex-1 px-6 py-3 sm:px-8 sm:py-3 bg-gray-600 text-white rounded-xl hover:bg-gray-700 transition-colors font-bold text-lg sm:text-xl disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveMemberFeeClick}
                      disabled={saving}
                      className="flex-1 px-6 py-3 sm:px-8 sm:py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors font-bold text-lg sm:text-xl disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {saving ? 'Saving...' : 'Save'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Cashmatic Information */}
          <div className="bg-pos-bg-secondary rounded-xl p-4 sm:p-6">
            <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold text-pos-text-primary mb-4">Cashmatic Terminal</h3>
           

            <div className="space-y-4 sm:space-y-5">
              {cashmaticTerminal ? (
                <div className="space-y-3 sm:space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span className="text-base sm:text-lg font-semibold text-pos-text-secondary">Status:</span>
                    <span className={`px-3 py-1 rounded-lg text-base sm:text-lg font-bold ${
                      cashmaticTerminal.enabled === 1 
                        ? 'bg-green-600 text-white' 
                        : 'bg-red-600 text-white'
                    }`}>
                      {cashmaticTerminal.enabled === 1 ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span className="text-base sm:text-lg font-semibold text-pos-text-secondary">Name:</span>
                    <span className="text-base sm:text-lg text-pos-text-primary break-words text-right sm:text-left">{cashmaticTerminal.name}</span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span className="text-base sm:text-lg font-semibold text-pos-text-secondary">Connection Type:</span>
                    <span className="text-base sm:text-lg text-pos-text-primary break-words text-right sm:text-left">{cashmaticTerminal.connection_type || 'N/A'}</span>
                  </div>
                  {(() => {
                    try {
                      let config = cashmaticTerminal.connection_string;
                      
                      // Try to parse as JSON first
                      if (typeof config === 'string') {
                        try {
                          config = JSON.parse(config);
                        } catch (e) {
                          // If not JSON, check if it's a TCP string format
                          if (config.startsWith('tcp://')) {
                            const match = config.match(/tcp:\/\/([^:]+):?(\d+)?/);
                            if (match) {
                              config = { ip: match[1], port: match[2] || '' };
                            }
                          }
                        }
                      }
                      
                      // Display all config fields
                      const configFields = [
                        { key: 'ip', label: 'IP Address', isMono: true },
                        { key: 'host', label: 'Host', isMono: true },
                        { key: 'gateway', label: 'Gateway', isMono: true },
                        { key: 'port', label: 'Port', isMono: true },
                        { key: 'username', label: 'Username', isMono: false },
                        { key: 'password', label: 'Password', isMono: false, isPassword: true },
                        { key: 'url', label: 'URL', isMono: true },
                      ];
                      
                      return (
                        <>
                          {configFields.map(field => {
                            const value = config[field.key];
                            if (!value && value !== 0) return null;
                            
                            return (
                              <div key={field.key} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                <span className="text-base sm:text-lg font-semibold text-pos-text-secondary">{field.label}:</span>
                                <span className={`text-base sm:text-lg text-pos-text-primary break-words text-right sm:text-left ${field.isMono ? 'font-mono' : ''}`}>
                                  {field.isPassword ? '••••••••' : String(value)}
                                </span>
                              </div>
                            );
                          })}
                          {/* Display any other fields not in our list */}
                          {Object.keys(config).filter(key => !configFields.find(f => f.key === key)).map(key => (
                            <div key={key} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                              <span className="text-base sm:text-lg font-semibold text-pos-text-secondary capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                              <span className="text-base sm:text-lg text-pos-text-primary break-words text-right sm:text-left">{String(config[key])}</span>
                            </div>
                          ))}
                        </>
                      );
                    } catch (e) {
                      console.error('Error parsing Cashmatic config:', e);
                      return (
                        <div className="flex flex-col gap-2">
                          <span className="text-base sm:text-lg font-semibold text-pos-text-secondary">Connection String:</span>
                          <span className="text-base sm:text-lg text-pos-text-primary break-words font-mono">{cashmaticTerminal.connection_string}</span>
                        </div>
                      );
                    }
                  })()}
                </div>
              ) : (
                <div className="text-center py-4 space-y-2">
                  <p className="text-base sm:text-lg text-pos-text-secondary font-semibold">
                    {terminalsError 
                      ? `Error loading terminals: ${terminalsError}` 
                      : 'No Cashmatic terminal configured'}
                  </p>
                  {!terminalsError && (
                    <button
                      onClick={() => handleOpenTerminalModal('cashmatic')}
                      className="mt-4 px-6 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors font-semibold text-lg"
                    >
                      Configure Cashmatic Terminal
                    </button>
                  )}
                  {terminalsError && (
                    <p className="text-sm text-pos-text-muted mt-2">
                      Please check the browser console for more details
                    </p>
                  )}
                </div>
              )}
              {cashmaticTerminal && (
                <button
                  onClick={() => handleOpenTerminalModal('cashmatic')}
                  className="w-full mt-4 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold text-lg"
                >
                  Edit Configuration
                </button>
              )}
            </div>
          </div>

          {/* Payworld Information */}
          <div className="bg-pos-bg-secondary rounded-xl p-4 sm:p-6">
            <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold text-pos-text-primary mb-4">Payworld Terminal</h3>
            

            <div className="space-y-4 sm:space-y-5">
              {payworldTerminal ? (
                <div className="space-y-3 sm:space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span className="text-base sm:text-lg font-semibold text-pos-text-secondary">Status:</span>
                    <span className={`px-3 py-1 rounded-lg text-base sm:text-lg font-bold ${
                      payworldTerminal.enabled === 1 
                        ? 'bg-green-600 text-white' 
                        : 'bg-red-600 text-white'
                    }`}>
                      {payworldTerminal.enabled === 1 ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span className="text-base sm:text-lg font-semibold text-pos-text-secondary">Name:</span>
                    <span className="text-base sm:text-lg text-pos-text-primary break-words text-right sm:text-left">{payworldTerminal.name}</span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span className="text-base sm:text-lg font-semibold text-pos-text-secondary">Connection Type:</span>
                    <span className="text-base sm:text-lg text-pos-text-primary break-words text-right sm:text-left">{payworldTerminal.connection_type || 'N/A'}</span>
                  </div>
                  {(() => {
                    try {
                      let config = payworldTerminal.connection_string;
                      
                      // Try to parse as JSON first
                      if (typeof config === 'string') {
                        try {
                          config = JSON.parse(config);
                        } catch (e) {
                          // If not JSON, check if it's a TCP string format
                          if (config.startsWith('tcp://')) {
                            const match = config.match(/tcp:\/\/([^:]+):?(\d+)?/);
                            if (match) {
                              config = { ip: match[1], port: match[2] || '' };
                            }
                          }
                        }
                      }
                      
                      // Display all config fields
                      const configFields = [
                        { key: 'ip', label: 'IP Address', isMono: true },
                        { key: 'host', label: 'Host', isMono: true },
                        { key: 'gateway', label: 'Gateway', isMono: true },
                        { key: 'port', label: 'Port', isMono: true },
                        { key: 'posId', label: 'POS ID', isMono: true },
                        { key: 'currencyCode', label: 'Currency Code', isMono: false },
                        { key: 'url', label: 'URL', isMono: true },
                      ];
                      
                      return (
                        <>
                          {configFields.map(field => {
                            const value = config[field.key];
                            if (!value && value !== 0) return null;
                            
                            return (
                              <div key={field.key} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                <span className="text-base sm:text-lg font-semibold text-pos-text-secondary">{field.label}:</span>
                                <span className={`text-base sm:text-lg text-pos-text-primary break-words text-right sm:text-left ${field.isMono ? 'font-mono' : ''}`}>
                                  {String(value)}
                                </span>
                              </div>
                            );
                          })}
                          {/* Display any other fields not in our list */}
                          {Object.keys(config).filter(key => !configFields.find(f => f.key === key)).map(key => (
                            <div key={key} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                              <span className="text-base sm:text-lg font-semibold text-pos-text-secondary capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                              <span className="text-base sm:text-lg text-pos-text-primary break-words text-right sm:text-left">{String(config[key])}</span>
                            </div>
                          ))}
                        </>
                      );
                    } catch (e) {
                      console.error('Error parsing Payworld config:', e);
                      return (
                        <div className="flex flex-col gap-2">
                          <span className="text-base sm:text-lg font-semibold text-pos-text-secondary">Connection String:</span>
                          <span className="text-base sm:text-lg text-pos-text-primary break-words font-mono">{payworldTerminal.connection_string}</span>
                        </div>
                      );
                    }
                  })()}
                </div>
              ) : (
                <div className="text-center py-4 space-y-2">
                  <p className="text-base sm:text-lg text-pos-text-secondary font-semibold">
                    {terminalsError 
                      ? `Error loading terminals: ${terminalsError}` 
                      : 'No Payworld terminal configured'}
                  </p>
                  {!terminalsError && (
                    <button
                      onClick={() => handleOpenTerminalModal('payworld')}
                      className="mt-4 px-6 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors font-semibold text-lg"
                    >
                      Configure Payworld Terminal
                    </button>
                  )}
                  {terminalsError && (
                    <p className="text-sm text-pos-text-muted mt-2">
                      Please check the browser console for more details
                    </p>
                  )}
                </div>
              )}
              {payworldTerminal && (
                <button
                  onClick={() => handleOpenTerminalModal('payworld')}
                  className="w-full mt-4 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold text-lg"
                >
                  Edit Configuration
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Save Rental Charge Confirmation Modal */}
      {showRentalModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-pos-bg-secondary rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-center w-16 h-16 mx-auto mb-4 bg-green-100 rounded-full">
              <svg className="w-8 h-8 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-center mb-2 text-pos-text-primary">Save Rental Charge</h2>
            <p className="text-pos-text-secondary text-center mb-6">
              Are you sure you want to save the rental charge as <span className="font-semibold text-pos-text-primary">€{parseFloat(formData.rentalCharge || 0).toFixed(2)}</span>?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowRentalModal(false)}
                className="flex-1 bg-pos-bg-primary text-pos-text-primary border-2 border-pos-border-secondary py-3 rounded-lg hover:bg-pos-bg-tertiary transition-colors font-medium text-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveRentalCharge}
                className="flex-1 bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition-colors font-medium text-lg"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Member Fee Confirmation Modal */}
      {showMemberFeeModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-pos-bg-secondary rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-center w-16 h-16 mx-auto mb-4 bg-green-100 rounded-full">
              <svg className="w-8 h-8 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-center mb-2 text-pos-text-primary">Save Member Fee</h2>
            <p className="text-pos-text-secondary text-center mb-6">
              Are you sure you want to save the member fee as <span className="font-semibold text-pos-text-primary">€{parseFloat(formData.memberFee || 0).toFixed(2)}</span>?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowMemberFeeModal(false)}
                className="flex-1 bg-pos-bg-primary text-pos-text-primary border-2 border-pos-border-secondary py-3 rounded-lg hover:bg-pos-bg-tertiary transition-colors font-medium text-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveMemberFee}
                className="flex-1 bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition-colors font-medium text-lg"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cashmatic Terminal Configuration Modal */}
      {showCashmaticModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-pos-bg-secondary rounded-xl w-full max-w-lg max-h-[90vh] shadow-2xl flex flex-col">
            {/* Header - Fixed */}
            <div className="flex items-center justify-between p-6 border-b-2 border-pos-border-primary flex-shrink-0">
              <h2 className="text-2xl font-bold text-pos-text-primary">
                {cashmaticTerminal ? 'Edit' : 'Configure'} Cashmatic Terminal
              </h2>
              <button
                onClick={() => {
                  setShowCashmaticModal(false);
                  setEditingTerminalType(null);
                }}
                className="p-2 hover:bg-pos-bg-primary rounded-lg transition-colors"
              >
                <svg className="w-6 h-6 text-pos-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Content - Scrollable */}
            <div className="flex-1 overflow-y-auto p-6">
              <div className="space-y-4">
              <div>
                <label className="block text-lg font-semibold text-pos-text-primary mb-2">Name *</label>
                <input
                  type="text"
                  name="name"
                  value={terminalFormData.name}
                  onChange={handleTerminalInputChange}
                  className={`w-full px-4 py-3 bg-pos-bg-primary border-2 rounded-xl text-pos-text-primary focus:outline-none ${
                    terminalErrors.name ? 'border-red-500' : 'border-pos-border-secondary focus:border-pos-interactive-primary'
                  }`}
                />
                {terminalErrors.name && <p className="text-red-500 text-sm mt-1">{terminalErrors.name}</p>}
              </div>

              <div>
                <label className="block text-lg font-semibold text-pos-text-primary mb-2">Connection Type *</label>
                <CustomSelect
                  value={terminalFormData.connectionType}
                  onChange={(e) => handleTerminalInputChange({ target: { name: 'connectionType', value: e.target.value } })}
                  options={[
                    { value: 'tcp', label: 'TCP/IP' },
                    { value: 'api', label: 'API' }
                  ]}
                  className="w-full"
                />
              </div>

              {(() => {
                const connType = String(terminalFormData.connectionType || '').toLowerCase().trim();
                return connType === 'tcp' || connType.includes('tcp');
              })() && (
                <>
                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">IP Address *</label>
                    <input
                      type="text"
                      name="ip"
                      value={terminalFormData.ip}
                      onChange={handleTerminalInputChange}
                      placeholder="192.168.1.100"
                      className={`w-full px-4 py-3 bg-pos-bg-primary border-2 rounded-xl text-pos-text-primary focus:outline-none ${
                        terminalErrors.ip ? 'border-red-500' : 'border-pos-border-secondary focus:border-pos-interactive-primary'
                      }`}
                    />
                    {terminalErrors.ip && <p className="text-red-500 text-sm mt-1">{terminalErrors.ip}</p>}
                  </div>

                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">Port *</label>
                    <input
                      type="text"
                      name="port"
                      value={terminalFormData.port}
                      onChange={handleTerminalInputChange}
                      placeholder="9100"
                      className={`w-full px-4 py-3 bg-pos-bg-primary border-2 rounded-xl text-pos-text-primary focus:outline-none ${
                        terminalErrors.port ? 'border-red-500' : 'border-pos-border-secondary focus:border-pos-interactive-primary'
                      }`}
                    />
                    {terminalErrors.port && <p className="text-red-500 text-sm mt-1">{terminalErrors.port}</p>}
                  </div>

                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">Username</label>
                    <input
                      type="text"
                      name="username"
                      value={terminalFormData.username}
                      onChange={handleTerminalInputChange}
                      className="w-full px-4 py-3 bg-pos-bg-primary border-2 border-pos-border-secondary rounded-xl text-pos-text-primary focus:outline-none focus:border-pos-interactive-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">Password</label>
                    <input
                      type="password"
                      name="password"
                      value={terminalFormData.password}
                      onChange={handleTerminalInputChange}
                      className="w-full px-4 py-3 bg-pos-bg-primary border-2 border-pos-border-secondary rounded-xl text-pos-text-primary focus:outline-none focus:border-pos-interactive-primary"
                    />
                  </div>
                </>
              )}

              {(() => {
                const connType = String(terminalFormData.connectionType || '').toLowerCase().trim();
                return connType === 'api' || connType.includes('api');
              })() && (
                <div>
                  <label className="block text-lg font-semibold text-pos-text-primary mb-2">URL *</label>
                  <input
                    type="text"
                    name="url"
                    value={terminalFormData.url}
                    onChange={handleTerminalInputChange}
                    placeholder="https://api.example.com"
                    className={`w-full px-4 py-3 bg-pos-bg-primary border-2 rounded-xl text-pos-text-primary focus:outline-none ${
                      terminalErrors.url ? 'border-red-500' : 'border-pos-border-secondary focus:border-pos-interactive-primary'
                    }`}
                  />
                  {terminalErrors.url && <p className="text-red-500 text-sm mt-1">{terminalErrors.url}</p>}
                </div>
              )}

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    name="enabled"
                    checked={terminalFormData.enabled}
                    onChange={handleTerminalInputChange}
                    className="w-5 h-5 rounded"
                  />
                  <label className="text-lg font-semibold text-pos-text-primary">Enabled</label>
                </div>
              </div>
            </div>

            {/* Footer - Fixed */}
            <div className="flex gap-3 p-6 border-t-2 border-pos-border-primary flex-shrink-0">
              <button
                onClick={() => {
                  setShowCashmaticModal(false);
                  setEditingTerminalType(null);
                }}
                className="flex-1 bg-pos-bg-primary text-pos-text-primary border-2 border-pos-border-secondary py-3 rounded-lg hover:bg-pos-bg-tertiary transition-colors font-medium text-lg"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveTerminal}
                disabled={saving}
                className="flex-1 bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition-colors font-medium text-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payworld Terminal Configuration Modal */}
      {showPayworldModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-pos-bg-secondary rounded-xl w-full max-w-lg max-h-[90vh] shadow-2xl flex flex-col">
            {/* Header - Fixed */}
            <div className="flex items-center justify-between p-6 border-b-2 border-pos-border-primary flex-shrink-0">
              <h2 className="text-2xl font-bold text-pos-text-primary">
                {payworldTerminal ? 'Edit' : 'Configure'} Payworld Terminal
              </h2>
              <button
                onClick={() => {
                  setShowPayworldModal(false);
                  setEditingTerminalType(null);
                }}
                className="p-2 hover:bg-pos-bg-primary rounded-lg transition-colors"
              >
                <svg className="w-6 h-6 text-pos-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Content - Scrollable */}
            <div className="flex-1 overflow-y-auto p-6">
              <div className="space-y-4">
              <div>
                <label className="block text-lg font-semibold text-pos-text-primary mb-2">Name *</label>
                <input
                  type="text"
                  name="name"
                  value={terminalFormData.name}
                  onChange={handleTerminalInputChange}
                  className={`w-full px-4 py-3 bg-pos-bg-primary border-2 rounded-xl text-pos-text-primary focus:outline-none ${
                    terminalErrors.name ? 'border-red-500' : 'border-pos-border-secondary focus:border-pos-interactive-primary'
                  }`}
                />
                {terminalErrors.name && <p className="text-red-500 text-sm mt-1">{terminalErrors.name}</p>}
              </div>

              <div>
                <label className="block text-lg font-semibold text-pos-text-primary mb-2">Connection Type *</label>
                <CustomSelect
                  value={terminalFormData.connectionType}
                  onChange={(e) => handleTerminalInputChange({ target: { name: 'connectionType', value: e.target.value } })}
                  options={[
                    { value: 'tcp', label: 'TCP/IP' },
                    { value: 'api', label: 'API' }
                  ]}
                  className="w-full"
                />
              </div>

              {(() => {
                const connType = String(terminalFormData.connectionType || '').toLowerCase().trim();
                return connType === 'tcp' || connType.includes('tcp');
              })() && (
                <>
                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">IP Address *</label>
                    <input
                      type="text"
                      name="ip"
                      value={terminalFormData.ip}
                      onChange={handleTerminalInputChange}
                      placeholder="192.168.1.100"
                      className={`w-full px-4 py-3 bg-pos-bg-primary border-2 rounded-xl text-pos-text-primary focus:outline-none ${
                        terminalErrors.ip ? 'border-red-500' : 'border-pos-border-secondary focus:border-pos-interactive-primary'
                      }`}
                    />
                    {terminalErrors.ip && <p className="text-red-500 text-sm mt-1">{terminalErrors.ip}</p>}
                  </div>

                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">Port *</label>
                    <input
                      type="text"
                      name="port"
                      value={terminalFormData.port}
                      onChange={handleTerminalInputChange}
                      placeholder="9100"
                      className={`w-full px-4 py-3 bg-pos-bg-primary border-2 rounded-xl text-pos-text-primary focus:outline-none ${
                        terminalErrors.port ? 'border-red-500' : 'border-pos-border-secondary focus:border-pos-interactive-primary'
                      }`}
                    />
                    {terminalErrors.port && <p className="text-red-500 text-sm mt-1">{terminalErrors.port}</p>}
                  </div>

                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">Host</label>
                    <input
                      type="text"
                      name="host"
                      value={terminalFormData.host}
                      onChange={handleTerminalInputChange}
                      placeholder="Host address (optional)"
                      className="w-full px-4 py-3 bg-pos-bg-primary border-2 border-pos-border-secondary rounded-xl text-pos-text-primary focus:outline-none focus:border-pos-interactive-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">Gateway</label>
                    <input
                      type="text"
                      name="gateway"
                      value={terminalFormData.gateway}
                      onChange={handleTerminalInputChange}
                      placeholder="Gateway address (optional)"
                      className="w-full px-4 py-3 bg-pos-bg-primary border-2 border-pos-border-secondary rounded-xl text-pos-text-primary focus:outline-none focus:border-pos-interactive-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">POS ID</label>
                    <input
                      type="text"
                      name="posId"
                      value={terminalFormData.posId}
                      onChange={handleTerminalInputChange}
                      placeholder="POS ID (optional)"
                      className="w-full px-4 py-3 bg-pos-bg-primary border-2 border-pos-border-secondary rounded-xl text-pos-text-primary focus:outline-none focus:border-pos-interactive-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">Currency Code</label>
                    <CustomSelect
                      value={terminalFormData.currencyCode}
                      onChange={(e) => handleTerminalInputChange({ target: { name: 'currencyCode', value: e.target.value } })}
                      options={[
                        { value: 'EUR', label: 'EUR (Euro)' },
                        { value: 'USD', label: 'USD (US Dollar)' },
                        { value: 'GBP', label: 'GBP (British Pound)' },
                        { value: 'CAD', label: 'CAD (Canadian Dollar)' },
                        { value: 'AUD', label: 'AUD (Australian Dollar)' }
                      ]}
                      className="w-full"
                    />
                  </div>
                </>
              )}

              {(() => {
                const connType = String(terminalFormData.connectionType || '').toLowerCase().trim();
                return connType === 'api' || connType.includes('api');
              })() && (
                <>
                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">URL *</label>
                    <input
                      type="text"
                      name="url"
                      value={terminalFormData.url}
                      onChange={handleTerminalInputChange}
                      placeholder="https://api.example.com"
                      className={`w-full px-4 py-3 bg-pos-bg-primary border-2 rounded-xl text-pos-text-primary focus:outline-none ${
                        terminalErrors.url ? 'border-red-500' : 'border-pos-border-secondary focus:border-pos-interactive-primary'
                      }`}
                    />
                    {terminalErrors.url && <p className="text-red-500 text-sm mt-1">{terminalErrors.url}</p>}
                  </div>

                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">Host</label>
                    <input
                      type="text"
                      name="host"
                      value={terminalFormData.host}
                      onChange={handleTerminalInputChange}
                      placeholder="Host address (optional)"
                      className="w-full px-4 py-3 bg-pos-bg-primary border-2 border-pos-border-secondary rounded-xl text-pos-text-primary focus:outline-none focus:border-pos-interactive-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-lg font-semibold text-pos-text-primary mb-2">Currency Code</label>
                    <CustomSelect
                      value={terminalFormData.currencyCode}
                      onChange={(e) => handleTerminalInputChange({ target: { name: 'currencyCode', value: e.target.value } })}
                      options={[
                        { value: 'EUR', label: 'EUR (Euro)' },
                        { value: 'USD', label: 'USD (US Dollar)' },
                        { value: 'GBP', label: 'GBP (British Pound)' },
                        { value: 'CAD', label: 'CAD (Canadian Dollar)' },
                        { value: 'AUD', label: 'AUD (Australian Dollar)' }
                      ]}
                      className="w-full"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  name="enabled"
                  checked={terminalFormData.enabled}
                  onChange={handleTerminalInputChange}
                  className="w-5 h-5 rounded"
                />
                <label className="text-lg font-semibold text-pos-text-primary">Enabled</label>
              </div>
            </div>
            </div>

            {/* Footer - Fixed */}
            <div className="flex gap-3 p-6 border-t-2 border-pos-border-primary flex-shrink-0">
              <button
                onClick={() => {
                  setShowPayworldModal(false);
                  setEditingTerminalType(null);
                }}
                className="flex-1 bg-pos-bg-primary text-pos-text-primary border-2 border-pos-border-secondary py-3 rounded-lg hover:bg-pos-bg-tertiary transition-colors font-medium text-lg"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveTerminal}
                disabled={saving}
                className="flex-1 bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition-colors font-medium text-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast.show && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ show: false, message: '', type: 'success' })}
        />
      )}

      {/* Virtual Keyboard */}
      {activeField && (
        <div
          className="fixed z-[60] bg-gray-800 border-2 border-gray-600 rounded-xl shadow-2xl p-4 overflow-x-auto"
          style={{
            top: `${keyboardPosition.top}px`,
            left: `${keyboardPosition.left}px`,
            width: `${Math.max(keyboardPosition.width, 800)}px`,
            minWidth: '800px',
            maxWidth: '95vw'
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="mb-2 text-sm text-gray-400 text-center">
            Active Field: <span className="text-gray-200 font-medium">{activeField.replace('_', ' ')}</span>
          </div>
          <div className="w-full min-w-[750px]">
            <VirtualKeyboard
              value={
                activeField === 'rentalCharge' ? (formData.rentalCharge || '') :
                activeField === 'memberFee' ? (formData.memberFee || '') : ''
              }
              onChange={handleKeypadChange}
              onInput={handleKeypadInput}
              onBackspace={handleKeypadBackspace}
              onClear={handleKeypadClear}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsManager;

