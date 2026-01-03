import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ApiService from '../../services/api';
import CountryFlag from '../../components/CountryFlag';
import Skeleton from '../../components/Skeleton';
import Toast from '../../components/Toast';
import VirtualKeyboard from '../../components/VirtualKeyboard';

const MemberSelectionPage = () => {
  const navigate = useNavigate();

  const [members, setMembers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMember, setSelectedMember] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  const [newMemberId, setNewMemberId] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');

  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [memberFee, setMemberFee] = useState(null);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [activeField, setActiveField] = useState(null);
  const [keyboardPosition, setKeyboardPosition] = useState({ top: 0, left: 0, width: 0 });
  const searchInputRef = useRef(null);
  const fullNameInputRef = useRef(null);
  const phoneInputRef = useRef(null);

  useEffect(() => {
    fetchMembers();
    loadSelectedMember();
    fetchMemberFee();
    fetchNextMemberId();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update keyboard position on scroll/resize
  useEffect(() => {
    if (!activeField) return;

    let inputRef;
    if (activeField === 'search') {
      inputRef = searchInputRef;
    } else if (activeField === 'fullName') {
      inputRef = fullNameInputRef;
    } else if (activeField === 'phone') {
      inputRef = phoneInputRef;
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

  const fetchNextMemberId = async () => {
    try {
      const response = await ApiService.getNextMemberId();
      if (response && response.nextMemberId) setNewMemberId(response.nextMemberId);
    } catch (error) {
      console.error('Error fetching next member ID:', error);
    }
  };

  const loadSelectedMember = () => {
    const storedMember = localStorage.getItem('selectedMember');
    if (storedMember) {
      try {
        setSelectedMember(JSON.parse(storedMember));
      } catch (error) {
        console.error('Error loading selected member:', error);
      }
    }
  };

  const fetchMembers = async () => {
    try {
      setLoading(true);
      const response = await ApiService.getMembers();
      
      // Handle different response structures
      let membersData = [];
      if (Array.isArray(response?.data?.data)) {
        membersData = response.data.data;
      } else if (Array.isArray(response?.data)) {
        membersData = response.data;
      } else if (Array.isArray(response)) {
        membersData = response;
      }
      
      setMembers(membersData);
    } catch (error) {
      console.error('Error fetching members:', error);
      setMembers([]); // Ensure members is always an array
      setToast({ show: true, message: 'Failed to load members', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const fetchMemberFee = async () => {
    try {
      const response = await ApiService.getMemberFees();
      if (response && response.data && response.data.length > 0) {
        const fee = response.data[0];
        setMemberFee(fee);

        const paymentTypeStr = localStorage.getItem('mosquePaymentType');
        if (paymentTypeStr) {
          try {
            const paymentType = JSON.parse(paymentTypeStr);
            if (paymentType && paymentType.id === 'membership') {
              localStorage.setItem('memberFeeAmount', fee.member_fee.toString());
            }
          } catch (e) {
            console.error('Error parsing payment type:', e);
          }
        }
      }
      // Removed blocking alert - allow users to view/select members even without fee configured
      // Fee will be checked when actually processing membership payment
    } catch (error) {
      console.error('Error fetching member fee:', error);
      // Removed blocking alert - allow users to continue even if fee fetch fails
    }
  };

  const handleSelectMember = (member) => {
    setSelectedMember({
      id: member.id,
      memberId: member.member_id,
      fullName: member.full_name,
      phone: member.phone,
      type: 'existing',
    });
    setShowCreateForm(false);

    const paymentTypeStr = localStorage.getItem('mosquePaymentType');
    try {
      const paymentType = paymentTypeStr ? JSON.parse(paymentTypeStr) : null;
      if (paymentType && paymentType.id === 'membership') {
        if (memberFee && memberFee.member_fee) {
          localStorage.setItem('memberFeeAmount', memberFee.member_fee.toString());
        }
      }
    } catch (error) {
      console.error('Error storing member fee:', error);
    }
  };

  const handlePhoneKeyDown = (e) => {
    // Allow: digits (0-9), +, backspace, delete, arrow keys, tab, etc.
    const allowedKeys = [
      'Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'Tab', 'Home', 'End', 'Enter'
    ];
    
    // Allow control keys
    if (e.ctrlKey || e.metaKey || allowedKeys.includes(e.key)) {
      return;
    }
    
    // Allow digits and +
    if (/[\d+]/.test(e.key)) {
      return;
    }
    
    // Allow space, dash, parentheses for formatting
    if (/[\s\-()]/.test(e.key)) {
      return;
    }
    
    // Block everything else (letters, special chars, etc.)
    e.preventDefault();
  };

  const handlePhoneChange = (e) => {
    let value = e.target.value;
    
    // Only allow digits, +, spaces, dashes, and parentheses
    value = value.replace(/[^\d+\s\-()]/g, '');
    
    // Count only digits (excluding +, spaces, dashes, parentheses)
    const digitCount = value.replace(/[^\d]/g, '').length;
    
    // Limit to 15 digits maximum (E.164 standard)
    if (digitCount > 15) {
      // Remove excess digits
      let digits = value.replace(/[^\d]/g, '');
      digits = digits.substring(0, 15);
      // Reconstruct with formatting
      const plus = value.startsWith('+') ? '+' : '';
      const formatted = value.replace(/[^\d+\s\-()]/g, '').replace(/[^\d]/g, '');
      value = plus + digits;
    }
    
    // Limit total length to 20 characters (including formatting)
    if (value.length > 20) {
      value = value.substring(0, 20);
    }
    
    setNewPhone(value);
    
    // Basic phone validation (recalculate digitCount after value modifications)
    const finalDigitCount = value.replace(/[^\d]/g, '').length;
    if (value.trim() && finalDigitCount < 7) {
      setPhoneError('Phone number must be at least 7 digits');
    } else if (finalDigitCount > 15) {
      setPhoneError('Phone number must not exceed 15 digits');
    } else {
      setPhoneError('');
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
    if (activeField === 'search') {
      setSearchQuery(prev => (prev || '') + key);
    } else if (activeField === 'fullName') {
      setNewFullName(prev => (prev || '') + key);
    } else if (activeField === 'phone') {
      // For phone, only allow digits, +, spaces, dashes, parentheses
      if (/[\d+\s\-()]/.test(key)) {
        const newValue = (newPhone || '') + key;
        // Apply phone validation
        const e = { target: { value: newValue } };
        handlePhoneChange(e);
      }
    }
  };

  const handleKeypadBackspace = () => {
    if (activeField === 'search') {
      setSearchQuery(prev => (prev || '').slice(0, -1));
    } else if (activeField === 'fullName') {
      setNewFullName(prev => (prev || '').slice(0, -1));
    } else if (activeField === 'phone') {
      const newValue = (newPhone || '').slice(0, -1);
      const e = { target: { value: newValue } };
      handlePhoneChange(e);
    }
  };

  const handleKeypadClear = () => {
    if (activeField === 'search') {
      setSearchQuery('');
    } else if (activeField === 'fullName') {
      setNewFullName('');
    } else if (activeField === 'phone') {
      setNewPhone('');
      setPhoneError('');
    }
  };

  const handleCreateMember = async () => {
    if (!newFullName.trim()) {
      setToast({ show: true, message: 'Please enter a full name', type: 'error' });
      return;
    }
    if (!newMemberId.trim()) {
      setToast({ show: true, message: 'Please enter a member ID', type: 'error' });
      return;
    }
    
    // Basic phone validation if provided
    if (newPhone.trim()) {
      const digitCount = newPhone.replace(/[^\d]/g, '').length;
      if (digitCount < 7 || digitCount > 15) {
        setToast({ show: true, message: 'Please enter a valid phone number (7-15 digits)', type: 'error' });
        return;
      }
    }

    try {
      setCreating(true);
      const response = await ApiService.createMember({
        member_id: newMemberId.trim(),
        full_name: newFullName.trim(),
        phone: newPhone.trim(),
      });

      const member = {
        id: response.id,
        memberId: response.member_id,
        fullName: response.full_name,
        phone: response.phone,
        type: 'new',
      };

      setSelectedMember(member);
      setShowCreateForm(false);
      setShowAddModal(false);

      const paymentTypeStr = localStorage.getItem('mosquePaymentType');
      try {
        const paymentType = paymentTypeStr ? JSON.parse(paymentTypeStr) : null;
        if (paymentType && paymentType.id === 'membership') {
          if (memberFee && memberFee.member_fee) {
            localStorage.setItem('memberFeeAmount', memberFee.member_fee.toString());
          }
        }
      } catch (error) {
        console.error('Error storing member fee:', error);
      }

      await fetchMembers();
      await fetchNextMemberId();

      setNewFullName('');
      setNewPhone('');
    } catch (error) {
      console.error('Error creating member:', error);
      setToast({ show: true, message: 'Failed to create member. Member ID might already exist.', type: 'error' });
    } finally {
      setCreating(false);
    }
  };

  const handleNext = () => {
    if (!selectedMember) {
      setToast({ show: true, message: 'Please select or create a member first', type: 'error' });
      return;
    }

    // Check for member fee only if processing membership payment
    const paymentTypeStr = localStorage.getItem('mosquePaymentType');
    try {
      const paymentType = paymentTypeStr ? JSON.parse(paymentTypeStr) : null;
      
      if (paymentType && paymentType.id === 'membership') {
        if (!memberFee || !memberFee.member_fee) {
          setToast({ show: true, message: 'No member fee configured. Please add a member fee in Settings before processing membership payments.', type: 'error' });
          return;
        }
      }
    } catch (error) {
      console.error('Error parsing payment type:', error);
    }

    localStorage.setItem('selectedMember', JSON.stringify(selectedMember));

    const sadakaType = localStorage.getItem('sadakaType');

    try {
      const paymentType = paymentTypeStr ? JSON.parse(paymentTypeStr) : null;

      if (paymentType && paymentType.id === 'sadaka' && sadakaType === 'named') {
        navigate('/mosque/sadaka-goal', { replace: true });
      } else if (paymentType && paymentType.id === 'rent') {
        navigate('/mosque/rent-datetime', { replace: true });
      } else {
        // Store the previous route explicitly for amount-entry page
        localStorage.setItem('amountEntryPreviousRoute', '/mosque/member-selection');
        navigate('/mosque/amount-entry', { replace: true });
      }
    } catch (error) {
      console.error('Error parsing payment type:', error);
      localStorage.setItem('amountEntryPreviousRoute', '/mosque/member-selection');
      navigate('/mosque/amount-entry', { replace: true });
    }
  };

  // ✅ FIX: geen navigate(-1) meer (voorkomt loops)
  const handleGoBack = () => {
    // First, check if we have a stored previous route
    const previousRoute = localStorage.getItem('memberSelectionPreviousRoute');
    if (previousRoute) {
      navigate(previousRoute, { replace: true });
      return;
    }

    // Fallback to payment type logic
    try {
      const paymentTypeStr = localStorage.getItem('mosquePaymentType');
      const paymentType = paymentTypeStr ? JSON.parse(paymentTypeStr) : null;

      if (paymentType?.id === 'sadaka') {
        navigate('/mosque/sadaka-selection', { replace: true });
        return;
      }

      navigate('/mosque-payment', { replace: true });
    } catch {
      navigate('/mosque-payment', { replace: true });
    }
  };

  const filteredMembers = (Array.isArray(members) ? members : []).filter((member) => {
    const q = searchQuery.toLowerCase();
    return (
      (member.member_id || '').toLowerCase().includes(q) ||
      (member.full_name || '').toLowerCase().includes(q) ||
      (member.phone || '').toLowerCase().includes(q)
    );
  });

  const BigRedSquareBtn = ({ active, onClick }) => (
    <button
      type="button"
      onClick={onClick}
      className={`
        p-3 rounded-xl transition-colors duration-200
        flex items-center justify-center
        shadow-md hover:shadow-lg
        ${active ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-red-500 hover:bg-red-600 text-white'}
      `}
    >
      <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
      </svg>
    </button>
  );

  const BigGreenContinueBtn = ({ disabled, onClick }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`
        p-2 rounded-xl transition-colors duration-200
        flex items-center justify-center
        shadow-md hover:shadow-lg
        ${disabled
          ? 'bg-green-900/40 text-white/50 cursor-not-allowed'
          : 'bg-green-600 hover:bg-green-700 text-white'
        }
      `}
    >
      <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
      </svg>
    </button>
  );

  return (
    <div className="min-h-screen bg-pos-bg-primary py-8">
      <div className="flex flex-col min-h-screen">

        {/* Header */}
        <div className="w-[70%] mx-auto border-2 border-pos-border-primary rounded-3xl overflow-hidden shadow-2xl mb-8">
          <div className="p-5 border-2 border-pos-border-secondary rounded-2xl m-5 bg-pos-bg-secondary">
            <div className="flex items-center justify-between">
              <button
                onClick={handleGoBack}
                className="p-3 bg-rose-500 hover:bg-rose-600 rounded-xl transition-colors duration-200 flex items-center justify-center shadow-md hover:shadow-lg"
                title="Go Back"
              >
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
              </button>

              <div className="flex-1 text-center">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-pos-text-primary">
                  Select Member
                </h1>
              </div>

              <BigRedSquareBtn
                active={showAddModal}
                onClick={() => {
                  setShowAddModal(true);
                  fetchNextMemberId();
                }}
              />
            </div>
          </div>
        </div>


        {/* Main Content */}
        <div className="flex-1 overflow-hidden pb-4">
          <div className="w-[70%] mx-auto border-2 border-pos-border-primary rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-5 border-2 border-pos-border-secondary rounded-2xl m-5 bg-pos-bg-secondary">
              <div className="h-full flex flex-col">
                <div className="flex-1 flex flex-col overflow-hidden">
                        {/* Search Bar */}
                    <div className="mb-4">
                      <div className="relative">
                        <input
                          ref={searchInputRef}
                          type="text"
                          placeholder="Search by ID, name or phone."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          onFocus={(e) => handleInputFocus('search', e)}
                          onBlur={handleInputBlur}
                          className="w-full px-8 py-4 text-2xl bg-pos-bg-primary border-4 border-pos-border-primary rounded-2xl text-pos-text-primary placeholder-pos-text-disabled focus:outline-none focus:border-pos-interactive-hover"
                        />
                        <div className="absolute right-8 top-1/2 -translate-y-1/2">
                          <svg 
                            className="w-8 h-8 text-pos-text-secondary" 
                            fill="none" 
                            stroke="currentColor" 
                            viewBox="0 0 24 24" 
                            strokeWidth={2.5}
                          >
                            <path 
                              strokeLinecap="round" 
                              strokeLinejoin="round" 
                              d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" 
                            />
                          </svg>
                        </div>
                      </div>
                    </div>

                    {/* Members List */}
                    <div className="flex-1 overflow-y-auto scrollbar-custom space-y-4">
                      {loading ? (
                        <div className="space-y-4">
                          {Array.from({ length: 6 }).map((_, index) => (
                            <div
                              key={index}
                              className="w-full rounded-3xl border-4 border-pos-border-primary bg-pos-bg-primary"
                            >
                              <div className="flex items-center justify-between px-8 py-4">
                                <div className="flex items-center gap-5">
                                  <Skeleton variant="button" width="120px" height="40px" className="rounded-xl" />
                                  <Skeleton variant="heading" width="200px" />
                                  <Skeleton variant="text" width="150px" />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : filteredMembers.length === 0 ? (
                        <div className="flex items-center justify-center h-full">
                          <div className="text-center">
                            <div className="flex justify-center mb-6">
                              <svg 
                                className="w-24 h-24 text-pos-text-secondary opacity-50" 
                                fill="none" 
                                stroke="currentColor" 
                                viewBox="0 0 24 24" 
                                strokeWidth={1.5}
                              >
                                <path 
                                  strokeLinecap="round" 
                                  strokeLinejoin="round" 
                                  d="M15 19.128a9.38 9.38 0 002.648.337 9.337 9.337 0 004.118 0c3.859-.78 7-4.02 7-8.51 0-4.49-3.141-7.73-7-8.51a9.337 9.337 0 00-4.118 0 9.38 9.38 0 00-2.648.337M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.116A12.318 12.318 0 018.623 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" 
                                />
                              </svg>
                            </div>
                            <p className="text-2xl font-bold text-pos-text-primary mb-2">No members found</p>
                            <p className="text-lg text-pos-text-secondary">Try a different search or create a new member</p>
                          </div>
                        </div>
                      ) : (
                        filteredMembers.map((member) => (
                          <div
                            key={member.id}
                            onClick={() => handleSelectMember(member)}
                            className={`w-full text-left rounded-2xl border-2 transition-all cursor-pointer ${
                              selectedMember?.id === member.id
                                ? 'border-green-600 bg-green-600 bg-opacity-10'
                                : 'border-pos-border-primary bg-pos-bg-primary hover:border-pos-interactive-hover'
                            }`}
                          >
                            <div className="flex items-center justify-between px-8 py-3">
                              <div className="text-2xl font-bold text-pos-text-primary flex items-center gap-5">
                                {member.member_id && (
                                  <span className="bg-blue-600 text-white px-5 py-2 rounded-xl text-xl font-extrabold">
                                    ID: {member.member_id}
                                  </span>
                                )}
                                <span>{member.full_name}</span>
                                {member.phone && (
                                  <span className="text-xl text-pos-text-secondary font-normal">
                                    📞 {member.phone}
                                  </span>
                                )}
                              </div>

                              {selectedMember?.id === member.id && (
                                <div className="flex-shrink-0 ml-3" onClick={(e) => e.stopPropagation()}>
                                  <BigGreenContinueBtn
                                    disabled={loading || creating}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleNext();
                                    }}
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
              </div>
            </div>
          </div>
        </div>


      </div>

      {/* Add Member Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-pos-bg-secondary border-2 border-pos-border-primary rounded-2xl shadow-2xl w-[90%] max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b-2 border-pos-border-primary">
              <h2 className="text-2xl font-bold text-pos-text-primary">Add New Member</h2>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewFullName('');
                  setNewPhone('');
                  setPhoneError('');
                }}
                className="p-2 hover:bg-pos-bg-primary rounded-lg transition-colors"
              >
                <svg className="w-6 h-6 text-pos-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-xl font-semibold text-pos-text-primary mb-2">Member ID *</label>
                  <input
                    type="text"
                    value={newMemberId}
                    readOnly
                    disabled
                    className="w-full px-6 py-3 text-xl bg-gray-700 cursor-not-allowed opacity-60 border-2 border-pos-border-primary rounded-xl text-pos-text-primary"
                  />
                </div>

                <div>
                  <label className="block text-xl font-semibold text-pos-text-primary mb-2">Full Name *</label>
                  <input
                    ref={fullNameInputRef}
                    type="text"
                    placeholder="Enter member's full name"
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    onFocus={(e) => handleInputFocus('fullName', e)}
                    onBlur={handleInputBlur}
                    className="w-full px-6 py-3 text-xl bg-pos-bg-primary border-2 border-pos-border-primary rounded-xl text-pos-text-primary"
                    disabled={creating}
                  />
                </div>

                <div>
                  <label className="block text-xl font-semibold text-pos-text-primary mb-2">Phone Number</label>
                  <div className="relative flex items-center">
                    <div className="absolute left-4 z-30 flex items-center justify-center mb-2">
                      <CountryFlag phone={newPhone} />
                    </div>
                    <input
                      ref={phoneInputRef}
                      type="tel"
                      placeholder="Enter phone number (optional) e.g. +31612345678"
                      value={newPhone}
                      onChange={handlePhoneChange}
                      onFocus={(e) => handleInputFocus('phone', e)}
                      onBlur={handleInputBlur}
                      onKeyDown={handlePhoneKeyDown}
                      onPaste={(e) => {
                        e.preventDefault();
                        const pasted = e.clipboardData.getData('text');
                        const cleaned = pasted.replace(/[^\d+\s\-()]/g, '');
                        if (cleaned) {
                          const digitCount = cleaned.replace(/[^\d]/g, '').length;
                          if (digitCount <= 15) {
                            setNewPhone(cleaned.substring(0, 20));
                            if (digitCount < 7) {
                              setPhoneError('Phone number must be at least 7 digits');
                            } else {
                              setPhoneError('');
                            }
                          }
                        }
                      }}
                      maxLength={20}
                      className={`w-full px-6 py-3 text-xl bg-pos-bg-primary border-2 rounded-xl text-pos-text-primary ${
                        phoneError 
                          ? 'border-red-500 focus:border-red-500' 
                          : 'border-pos-border-primary focus:border-pos-interactive-hover'
                      }`}
                      style={{ 
                        paddingLeft: newPhone && newPhone.replace(/[^\d+]/g, '').length > 0 ? '4rem' : '1.5rem'
                      }}
                      disabled={creating}
                    />
                  </div>
                  {phoneError && (
                    <p className="text-red-500 text-sm mt-1">{phoneError}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-4 p-6 border-t-2 border-pos-border-primary">
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewFullName('');
                  setNewPhone('');
                  setPhoneError('');
                }}
                className="px-6 py-3 bg-pos-bg-primary border-2 border-pos-border-primary rounded-xl text-pos-text-primary font-semibold hover:bg-pos-bg-secondary transition-colors"
                disabled={creating}
              >
                Cancel
              </button>
              <button
                onClick={handleCreateMember}
                disabled={!newFullName.trim() || !newMemberId.trim() || creating}
                className={`px-6 py-3 rounded-xl font-semibold transition-colors ${
                  (!newFullName.trim() || !newMemberId.trim() || creating)
                    ? 'bg-green-900/40 border-2 border-green-900/60 text-white/50 cursor-not-allowed'
                    : 'bg-green-600 hover:bg-green-700 text-white'
                }`}
              >
                {creating ? 'Creating...' : 'Create Member'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Modal */}
      {activeField && (
        <div
          className="fixed z-[60] bg-pos-bg-secondary border-2 border-pos-border-primary rounded-xl shadow-2xl p-4 overflow-x-auto"
          style={{
            top: `${keyboardPosition.top}px`,
            left: `${keyboardPosition.left}px`,
            width: `${Math.max(keyboardPosition.width, 800)}px`,
            minWidth: '800px',
            maxWidth: '95vw'
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="mb-2 text-sm text-pos-text-muted text-center">
            Active Field: <span className="text-pos-text-primary font-medium">
              {activeField === 'search' ? 'Search' : activeField === 'fullName' ? 'Full Name' : 'Phone Number'}
            </span>
          </div>
          <div className="w-full min-w-[750px]">
            <VirtualKeyboard
              value={
                activeField === 'search' ? (searchQuery || '') :
                activeField === 'fullName' ? (newFullName || '') : 
                (newPhone || '')
              }
              onChange={
                activeField === 'search' ? setSearchQuery :
                activeField === 'fullName' ? setNewFullName : 
                (value) => {
                  const e = { target: { value } };
                  handlePhoneChange(e);
                }
              }
              onInput={handleKeypadInput}
              onBackspace={handleKeypadBackspace}
              onClear={handleKeypadClear}
            />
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
    </div>
  );
};

export default MemberSelectionPage;
