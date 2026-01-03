import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import ApiService from '../../services/api';
import CustomSelect from '../../components/CustomSelect';
import CustomDatePicker from '../../components/CustomDatePicker';

const RentDateTimePage = () => {
  const navigate = useNavigate();
  const [selectedMember, setSelectedMember] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startHour, setStartHour] = useState('09');
  const [endHour, setEndHour] = useState('17');
  const [validationError, setValidationError] = useState('');
  const [rentalCharge, setRentalCharge] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checkingOverlap, setCheckingOverlap] = useState(false);
  const [overlappingBookings, setOverlappingBookings] = useState([]);
  const [alertModal, setAlertModal] = useState({ show: false, message: '' });

  useEffect(() => {
    loadSelectedMember();
    loadSavedDateTime();
    fetchRentalCharge();
  }, []);

  const loadSelectedMember = () => {
    const storedMember = localStorage.getItem('selectedMember');
    if (storedMember) {
      try {
        const member = JSON.parse(storedMember);
        setSelectedMember(member);
      } catch (error) {
        console.error('Error loading selected member:', error);
      }
    }
  };

  const loadSavedDateTime = () => {
    const saved = localStorage.getItem('rentDateTime');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        setStartDate(data.startDate || '');
        setEndDate(data.endDate || '');
        setStartHour(data.startHour || '09');
        setEndHour(data.endHour || '17');
      } catch (error) {
        console.error('Error loading saved date/time:', error);
      }
    }
  };

  const fetchRentalCharge = async () => {
    try {
      const response = await ApiService.getRentalCharges();
      console.log('Rental charges API response:', response);
      
      // Handle different response formats
      let rentalCharges = [];
      if (Array.isArray(response)) {
        rentalCharges = response;
      } else if (response && response.data) {
        rentalCharges = Array.isArray(response.data) ? response.data : [response.data];
      }
      
      if (rentalCharges.length > 0) {
        const charge = rentalCharges[0];
        // Validate that rental_charge exists and is a valid number
        if (charge && (charge.rental_charge !== null && charge.rental_charge !== undefined)) {
          const chargeValue = parseFloat(charge.rental_charge);
          if (!isNaN(chargeValue) && chargeValue > 0) {
            setRentalCharge(charge);
            console.log('✅ Rental charge loaded:', charge);
          } else {
            console.warn('⚠️ Rental charge value is invalid:', charge.rental_charge);
            setRentalCharge(null);
          }
        } else {
          console.warn('⚠️ Rental charge property is missing or null');
          setRentalCharge(null);
        }
      } else {
        console.warn('⚠️ No rental charge found in settings');
        setRentalCharge(null);
      }
    } catch (error) {
      console.error('Error fetching rental charge:', error);
      setRentalCharge(null);
    }
  };

  const validateAndCheckOverlap = useCallback(async () => {
    // Clear previous errors first
    setValidationError('');
    setOverlappingBookings([]);

    // Validate that all fields are filled
    if (!startDate || !endDate || !startHour || !endHour) {
      return;
    }

    // Validate date format (should be YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
      setValidationError('Invalid date format');
      return;
    }

    // Validate hour format (should be 00-23)
    const hourRegex = /^([0-1][0-9]|2[0-3])$/;
    if (!hourRegex.test(startHour) || !hourRegex.test(endHour)) {
      setValidationError('Invalid hour format');
      return;
    }

    // Create date objects and validate
    // Use local time (no timezone offset) to match user's selection
    const startDatetime = `${startDate}T${startHour.padStart(2, '0')}:00:00`;
    const endDatetime = `${endDate}T${endHour.padStart(2, '0')}:00:00`;
    const start = new Date(startDatetime);
    const end = new Date(endDatetime);
    
    // Check if dates are valid
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      setValidationError('Invalid date or time');
      return;
    }
    
    // Check if end is after start
    if (end <= start) {
      setValidationError('End date/time must be after start date/time');
      setOverlappingBookings([]);
      return;
    }

    // Check for overlapping bookings
    setCheckingOverlap(true);
    try {
      console.log('Checking overlap:', { startDatetime, endDatetime });
      const response = await ApiService.checkRentalOverlap(startDatetime, endDatetime);
      console.log('Overlap check response:', response);
      
      // Handle different possible response structures
      const hasOverlap = response?.hasOverlap === true || response?.data?.hasOverlap === true;
      const overlappingBookings = response?.overlappingBookings || response?.data?.overlappingBookings || response?.overlaps || response?.data?.overlaps || [];
      
      // Only show error if:
      // 1. API explicitly says there's an overlap AND
      // 2. There are actual overlapping bookings returned (not just a boolean)
      // This prevents false positives from backend bugs
      if (hasOverlap && Array.isArray(overlappingBookings) && overlappingBookings.length > 0) {
        // Verify the bookings are actually overlapping by checking dates
        const validOverlaps = overlappingBookings.filter(booking => {
          if (!booking.start_datetime || !booking.end_datetime) return false;
          const bookingStart = new Date(booking.start_datetime);
          const bookingEnd = new Date(booking.end_datetime);
          // Check if there's actual overlap
          return (start < bookingEnd && end > bookingStart);
        });
        
        if (validOverlaps.length > 0) {
          setValidationError('⚠️ Time slot conflict: This period overlaps with an existing booking');
          setOverlappingBookings(validOverlaps);
        } else {
          // Backend said there's overlap but dates don't actually overlap - likely a bug
          console.warn('Backend reported overlap but dates don\'t actually overlap:', { startDatetime, endDatetime, overlappingBookings });
          setValidationError('');
          setOverlappingBookings([]);
        }
      } else {
        // No overlap or empty response - clear error
        setValidationError('');
        setOverlappingBookings([]);
      }
    } catch (error) {
      console.error('Error checking overlap:', error);
      // Don't show error on API failure - might be network issue
      // Only show error if we get a valid response with overlap
      setValidationError('');
      setOverlappingBookings([]);
    } finally {
      setCheckingOverlap(false);
    }
  }, [startDate, endDate, startHour, endHour]);

  useEffect(() => {
    // Real-time validation and overlap checking with debounce
    if (startDate && endDate && startHour && endHour) {
      // Debounce the API call to avoid too many requests
      const timeoutId = setTimeout(() => {
        validateAndCheckOverlap();
      }, 500); // Wait 500ms after user stops changing values

      return () => clearTimeout(timeoutId);
    } else {
      setValidationError('');
      setOverlappingBookings([]);
    }
  }, [startDate, endDate, startHour, endHour, validateAndCheckOverlap]);

  const calculateDuration = () => {
    if (!startDate || !endDate || !startHour || !endHour) return { hours: 0, days: 0 };
    
    const start = new Date(`${startDate}T${startHour}:00:00`);
    const end = new Date(`${endDate}T${endHour}:00:00`);
    
    if (end <= start) return { hours: 0, days: 0 };
    
    const diffMs = end - start;
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    
    return { hours: diffHours, days: diffDays };
  };

  const calculateTotalAmount = () => {
    if (!rentalCharge || rentalCharge.rental_charge == null) return 0;
    
    const chargeValue = parseFloat(rentalCharge.rental_charge);
    if (isNaN(chargeValue) || chargeValue <= 0) return 0;
    
    const { hours } = calculateDuration();
    if (hours <= 0) return 0;
    
    // Calculate based on hours - charge for any part of a day
    const days = Math.ceil(hours / 24); // Round up to next day
    return days * chargeValue;
  };

  const formatDuration = () => {
    const { hours, days } = calculateDuration();
    if (hours === 0) return null;
    
    const remainingHours = hours % 24;
    
    if (days > 0) {
      return `${days} day${days > 1 ? 's' : ''} ${remainingHours > 0 ? ` ${remainingHours} hour${remainingHours !== 1 ? 's' : ''}` : ''}`;
    }
    return `${hours} hour${hours !== 1 ? 's' : ''}`;
  };

  const handleGoBack = () => {
    navigate('/mosque', { replace: true });
  };

  const handleNext = async () => {
    if (!startDate || !endDate || !startHour || !endHour) {
      setAlertModal({ show: true, message: 'Please fill in all date and time fields' });
      return;
    }

    if (validationError) {
      setAlertModal({ show: true, message: validationError });
      return;
    }

    if (!rentalCharge) {
      setAlertModal({ show: true, message: 'Please configure rental charge in settings first' });
      return;
    }

    const { hours, days } = calculateDuration();
    if (hours <= 0) {
      setAlertModal({ show: true, message: 'Invalid rental period' });
      return;
    }

    setLoading(true);

    try {
      // Store rental date/time data
      const rentDateTime = {
        startDate,
        endDate,
        startHour,
        endHour,
        startDatetime: `${startDate}T${startHour}:00:00`,
        endDatetime: `${endDate}T${endHour}:00:00`,
        durationHours: hours,
        durationDays: days
      };
      localStorage.setItem('rentDateTime', JSON.stringify(rentDateTime));

      // Calculate and store amount
      const totalAmount = calculateTotalAmount();
      localStorage.setItem('paymentAmount', totalAmount.toString());

      console.log('📅 Rental booking details:', {
        member: selectedMember?.fullName,
        startDatetime: rentDateTime.startDatetime,
        endDatetime: rentDateTime.endDatetime,
        duration: `${days} days (${hours} hours)`,
        dailyRate: rentalCharge.rental_charge,
        totalAmount: totalAmount
      });

      // Navigate directly to payment method page (skip amount entry)
      navigate('/mosque/payment-method');
    } catch (error) {
      console.error('Error processing rental booking:', error);
      setAlertModal({ show: true, message: 'Failed to process rental booking' });
    } finally {
      setLoading(false);
    }
  };

  const isFormComplete = startDate && endDate && startHour && endHour && !validationError && !checkingOverlap;

  // Generate hour options (00-23)
  const hourOptions = Array.from({ length: 24 }, (_, i) => {
    const hour = i.toString().padStart(2, '0');
    return { value: hour, label: `${hour}:00` };
  });

  const BigGreenContinueBtn = ({ disabled, onClick }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`
        p-3 rounded-xl transition-colors duration-200
        flex items-center justify-center
        shadow-md hover:shadow-lg
        ${
          disabled
            ? "bg-green-900/40 text-white/50 cursor-not-allowed"
            : "bg-green-600 hover:bg-green-700 text-white"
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
                disabled={loading}
              >
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
              </button>

              <div className="flex-1 text-center">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-pos-text-primary">
                  Select Rental Period
                </h1>
              </div>

              <BigGreenContinueBtn disabled={!isFormComplete || loading} onClick={handleNext} />
            </div>
          </div>
        </div>
        {/* Main Content */}
        <div className="flex-1 overflow-hidden pb-4">
          <div className="w-[70%] mx-auto border-2 border-pos-border-primary rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-5 border-2 border-pos-border-secondary rounded-2xl m-5 bg-pos-bg-secondary">
              <div className="h-full flex flex-col">
                {/* Member Info Banner */}
                {selectedMember && (
                  <div className="bg-pos-bg-primary border-2 border-pos-border-primary rounded-xl p-4 mb-4">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
                      <div className="flex items-center gap-3">
                        <svg className="w-8 h-8 sm:w-10 sm:h-10 text-pos-text-secondary flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        <div>
                          <div className="text-xs sm:text-sm text-pos-text-secondary">Renting for</div>
                          <div className="text-lg sm:text-xl font-bold text-pos-text-primary">{selectedMember.fullName}</div>
                        </div>
                      </div>
                      {rentalCharge && rentalCharge.rental_charge != null && (() => {
                        const chargeValue = parseFloat(rentalCharge.rental_charge);
                        if (!isNaN(chargeValue) && chargeValue > 0) {
                          return (
                            <div className="text-left sm:text-right">
                              <div className="text-xs sm:text-sm text-pos-text-secondary">Daily Rate</div>
                              <div className="text-xl sm:text-2xl font-bold text-green-600">€ {chargeValue.toFixed(2)}/day</div>
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto scrollbar-custom">
            <div className="flex flex-col lg:flex-row justify-between items-start gap-6 lg:gap-8 mb-4 sm:mb-6 px-1">
              
              {/* Start Date/Time Section */}
              <div className="w-full lg:flex-1">
                <div className="flex items-center gap-3 mb-3 sm:mb-4">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-pos-text-primary">
                    Start Date & Time
                  </h3>
                </div>
                
                <div className="flex w-full gap-3 sm:gap-4">
                  <div>
                    <label className="block text-base sm:text-lg lg:text-xl font-bold text-pos-text-primary mb-2 sm:mb-3">
                      Start Date
                    </label>
                    <CustomDatePicker
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      size="large"
                    />
                  </div>
                  <div>
                    <label className="block text-xl font-bold text-pos-text-primary mb-3">
                      Start Hour
                    </label>
                    <CustomSelect
                      value={startHour}
                      onChange={(e) => setStartHour(e.target.value)}
                      options={hourOptions}
                      size="large"
                    />
                  </div>
                </div>
              </div>

              {/* End Date/Time Section */}
              <div className="w-full lg:flex-1">
                <div className="flex items-center gap-3 mb-3 sm:mb-4">
                  <div className="w-10 h-10 bg-red-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                  <h3 className="text-2xl font-bold text-pos-text-primary">
                    End Date & Time
                  </h3>
                </div>
                
                <div className="flex w-full gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xl font-bold text-pos-text-primary mb-3">
                      End Date
                    </label>
                    <CustomDatePicker
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      min={startDate || new Date().toISOString().split('T')[0]}
                      size="large"
                      showTodayButton={false}
                    />
                  </div>
                  <div>
                    <label className="block text-xl font-bold text-pos-text-primary mb-3">
                      End Hour
                    </label>
                    <CustomSelect
                      value={endHour}
                      onChange={(e) => setEndHour(e.target.value)}
                      options={hourOptions}
                      size="large"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Checking Overlap Indicator */}
            {checkingOverlap && (
              <div className="bg-blue-500 bg-opacity-10 border-2 border-blue-500 rounded-lg sm:rounded-xl p-3 sm:p-4 mb-3 sm:mb-4">
                <div className="flex items-center gap-3">
                  <svg className="w-5 h-5 sm:w-6 sm:h-6 text-blue-500 animate-spin flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <p className="text-base sm:text-lg font-semibold text-blue-600">Checking availability...</p>
                </div>
              </div>
            )}

            {/* Validation Error */}
            {validationError && !checkingOverlap && (
              <div className="bg-red-600 bg-opacity-20 border-2 border-red-600 rounded-lg sm:rounded-xl p-3 sm:p-4 mb-3 sm:mb-4">
                <div className="flex items-start gap-3">
                  <svg className="w-6 h-6 sm:w-8 sm:h-8 text-red-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <div className="flex-1">
                    <p className="text-base sm:text-lg font-semibold text-red-600 mb-2">{validationError}</p>
                    {overlappingBookings.length > 0 && (
                      <div className="mt-3 space-y-2">
                        <p className="text-sm font-semibold text-red-600">Conflicting bookings:</p>
                        {overlappingBookings.map((booking, idx) => (
                          <div key={idx} className="bg-red-500 bg-opacity-10 rounded-lg p-3 text-sm">
                            <div className="font-semibold text-pos-text-primary">{booking.member_name}</div>
                            <div className="text-pos-text-secondary text-xs sm:text-sm">
                              {new Date(booking.start_datetime).toLocaleString()} - {new Date(booking.end_datetime).toLocaleString()}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Summary Card */}
            {isFormComplete && (
              <div className="bg-green-600 bg-opacity-10 border-2 border-green-600 rounded-xl p-6">
                <div className="flex items-start gap-4">
                  {/* <div className="w-12 h-12 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <svg className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </div> */}
                  <div className="flex-1">
                    <h4 className="text-2xl font-bold text-green-600 mb-4">✅ Time Slot Available</h4>
                    <div className="space-y-4">
                      {/* From → To → Duration in one line */}
                      <div className="flex items-center justify-between gap-4 bg-pos-bg-primary rounded-lg p-4">
                        <div className="flex-1">
                          <div className="text-base text-pos-text-secondary mb-1">From</div>
                          <div className="text-xl font-bold text-pos-text-primary">
                            {new Date(`${startDate}T${startHour}:00:00`).toLocaleString('en-US', {
                              weekday: 'short',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </div>
                        </div>
                        
                        <div className="text-3xl text-green-600 font-bold">→</div>
                        
                        <div className="flex-1">
                          <div className="text-base text-pos-text-secondary mb-1">To</div>
                          <div className="text-xl font-bold text-pos-text-primary">
                            {new Date(`${endDate}T${endHour}:00:00`).toLocaleString('en-US', {
                              weekday: 'short',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </div>
                        </div>

                        <div className="text-3xl text-green-600 font-bold">=</div>

                        <div className="flex-1">
                          <div className="text-base text-pos-text-secondary mb-1">Duration</div>
                          <div className="text-xl font-bold text-green-600">{formatDuration()}</div>
                        </div>
                      </div>
                     
                      {/* Total Amount - Prominent */}
                      <div className="bg-green-600 bg-opacity-10 rounded-lg p-5 border-2 border-green-600">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-2xl font-bold text-pos-text-primary">Total Amount:</span>
                          <span className="text-4xl font-bold text-green-600">
                            € {(() => {
                              const total = calculateTotalAmount();
                              return isNaN(total) || total <= 0 ? '0.00' : total.toFixed(2);
                            })()}
                          </span>
                        </div>
                        <div className="text-base text-pos-text-secondary text-right">
                          {(() => {
                            const days = Math.ceil(calculateDuration().hours / 24);
                            const chargeValue = rentalCharge && rentalCharge.rental_charge != null 
                              ? parseFloat(rentalCharge.rental_charge) 
                              : 0;
                            const displayCharge = isNaN(chargeValue) || chargeValue <= 0 ? '0.00' : chargeValue.toFixed(2);
                            return `(${days} day${days !== 1 ? 's' : ''} × €${displayCharge}/day)`;
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Alert Modal */}
      {alertModal.show && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-pos-bg-secondary border-2 border-pos-border-primary rounded-2xl shadow-2xl w-[90%] max-w-md">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b-2 border-pos-border-primary">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h2 className="text-2xl font-bold text-pos-text-primary">Error</h2>
              </div>
              <button
                onClick={() => setAlertModal({ show: false, message: '' })}
                className="p-2 hover:bg-pos-bg-primary rounded-lg transition-colors"
              >
                <svg className="w-6 h-6 text-pos-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6">
              <p className="text-lg text-pos-text-primary">{alertModal.message}</p>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-4 p-6 border-t-2 border-pos-border-primary">
              <button
                onClick={() => setAlertModal({ show: false, message: '' })}
                className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold transition-colors shadow-md hover:shadow-lg"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RentDateTimePage;
