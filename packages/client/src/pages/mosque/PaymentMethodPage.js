import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import ApiService from '../../services/api';
import Skeleton from '../../components/Skeleton';
import { getImagePath } from '../../utils/imagePath';

const PaymentMethodPage = () => {
  const navigate = useNavigate();

  const formatAmount = useCallback((value) => {
    const num = typeof value === 'number' && !Number.isNaN(value) ? value : 0;
    return num.toFixed(2);
  }, []);

  const [selectedMethod, setSelectedMethod] = useState(null);
  const [memberInfo, setMemberInfo] = useState(null);
  const [amount, setAmount] = useState('0');
  const [paymentType, setPaymentType] = useState(null);
  const [sadakaGoal, setSadakaGoal] = useState(null);
  const [sadakaType, setSadakaType] = useState(null);
  const [rentDateTime, setRentDateTime] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [loading, setLoading] = useState(true);

  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState("error");

  // Auto-dismiss toast after 3.5 seconds
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => {
        setToastMessage("");
      }, 3500); // 3.5 seconds

      return () => clearTimeout(timer);
    }
  }, [toastMessage]);
  const [manualChangeAmount, setManualChangeAmount] = useState(0);
  const [showManualChangeModal, setShowManualChangeModal] = useState(false);
  const [errorModal, setErrorModal] = useState({ show: false, message: "" });

  // Cashmatic state
  const [cashmaticSessionId, setCashmaticSessionId] = useState(null);
  const [cashmaticPolling, setCashmaticPolling] = useState(false);
  const [cashmaticInfo, setCashmaticInfo] = useState({
    requested: 0,
    inserted: 0,
    dispensed: 0,
    notDispensed: 0,
    state: null,
  });
  const [showCashmaticModal, setShowCashmaticModal] = useState(false);

  // Payworld state
  const [showPayworldModal, setShowPayworldModal] = useState(false);
  const [payworldStatus, setPayworldStatus] = useState({
    state: "IDLE", // 'IN_PROGRESS' | 'APPROVED' | 'DECLINED' | 'CANCELLED' | 'ERROR'
    message: "",
    details: null,
  });
  const [payworldSessionId, setPayworldSessionId] = useState(null);
  const [payworldPolling, setPayworldPolling] = useState(false);
  const payworldFinalizedRef = useRef(false);

  const handleConfirm = useCallback(() => {
    // Payment already processed, just navigate
    const paymentData = {
      amount: parseFloat(amount),
      member_id: memberInfo?.id,
      payment_type: paymentType?.id,
      reference: `${paymentType?.titleEn || 'Payment'} - ${memberInfo?.fullName}`
    };
    localStorage.setItem('paymentData', JSON.stringify(paymentData));

    console.log('Navigating to ticket-selection...');
    navigate('/mosque/ticket-selection');
  }, [amount, memberInfo, paymentType, navigate]);

  // Store payment data function
  const storePaymentData = useCallback(async (paymentMethod, paymentDetails) => {
    try {
      const transactionId = `${paymentMethod.toUpperCase()}-${Date.now()}`;

      // Complete payment data object
      const paymentData = {
        transactionId,
        amount: parseFloat(amount),
        member_id: memberInfo?.id,
        member_name: memberInfo?.fullName,
        payment_type: paymentType?.id,
        payment_type_title: paymentType?.titleEn,
        sadaka_goal: sadakaGoal?.titleEn,
        sadaka_type: sadakaType,
        rent_datetime: rentDateTime,
        payment_method: paymentMethod,
        timestamp: new Date().toISOString(),
        ...paymentDetails
      };

      // Store in localStorage for immediate use
      localStorage.setItem('transactionId', transactionId);
      localStorage.setItem('paymentMethod', paymentMethod);
      localStorage.setItem('paymentData', JSON.stringify(paymentData));
      localStorage.setItem('paymentResult', JSON.stringify({
        success: true,
        ...paymentDetails
      }));

      console.log('Payment data stored:', paymentData);

      // If this is a rental payment, create rental booking in database
      if (paymentType?.id === 'rent' && rentDateTime) {
        try {
          console.log('📅 Creating rental booking in database...');
          const bookingData = {
            member_id: memberInfo?.id,
            member_name: memberInfo?.fullName,
            start_datetime: rentDateTime.startDatetime,
            end_datetime: rentDateTime.endDatetime,
            duration_hours: rentDateTime.durationHours,
            amount: parseFloat(amount),
            transaction_id: transactionId,
            payment_method: paymentMethod,
            status: 'active'
          };

          const bookingResponse = await ApiService.createRentalBooking(bookingData);
          console.log('✅ Rental booking created:', bookingResponse);
        } catch (bookingError) {
          console.error('❌ Error creating rental booking:', bookingError);
          // Don't fail the payment, just log the error
        }
      }

      return paymentData;
    } catch (error) {
      console.error('Error storing payment data:', error);
      throw error;
    }
  }, [amount, memberInfo, paymentType, sadakaGoal, sadakaType, rentDateTime]);

  // Handle manual change confirmation
  const handleManualChangeConfirm = useCallback(() => {
    setShowManualChangeModal(false);
    setToastType("success");
    setToastMessage("Payment completed successfully!");

    // Navigate to confirmation after manual change is acknowledged
    setTimeout(() => {
      handleConfirm();
    }, 1500);
  }, [handleConfirm]);

  useEffect(() => {
    const member = JSON.parse(localStorage.getItem('selectedMember') || 'null');
    const amt = localStorage.getItem('paymentAmount') || '0';
    const type = JSON.parse(localStorage.getItem('mosquePaymentType') || 'null');
    const goal = JSON.parse(localStorage.getItem('sadakaGoal') || 'null');
    const sType = localStorage.getItem('sadakaType');
    const rentDT = JSON.parse(localStorage.getItem('rentDateTime') || 'null');

    setMemberInfo(member);
    setAmount(amt);
    setPaymentType(type);
    setSadakaGoal(goal);
    setSadakaType(sType);
    setRentDateTime(rentDT);
    setLoading(false);
  }, []);

  // Poll Cashmatic payment status
  useEffect(() => {
    console.log("Cashmatic polling effect triggered", cashmaticPolling, cashmaticSessionId);
    if (!cashmaticPolling || !cashmaticSessionId) return;

    const poll = async () => {
      console.log("Start polling");
      try {
        const res = await ApiService.getCashmaticStatus(cashmaticSessionId);
        const s = res.data || res;
        console.log("Cashmatic status:", s);

        // Handle error state from server
        if (!s || !s.success || s.error || s.errorMessage || s.message) {
          const errorMsg = s?.error || s?.errorMessage || s?.message || 'Cashmatic terminal not configured. Please configure the terminal in settings.';
          // Only log if it's not the expected "terminal not configured" error
          if (!errorMsg.includes('not configured') && !errorMsg.includes('not enabled')) {
            console.error("Cashmatic error:", errorMsg);
          }
          setCashmaticPolling(false);
          setCashmaticSessionId(null);
          setProcessing(false);
          setToastType("error");
          setToastMessage("Cashmatic communication error: " + errorMsg);
          setShowCashmaticModal(false);
          return;
        }

        // Ensure we have valid data
        if (!s.data && !s.requestedAmount) {
          console.error("Invalid Cashmatic status response:", s);
          return;
        }

        const statusData = s.data || s;
        
        // Extract amounts from response
        const requestedFromResponse = (statusData.requestedAmount || 0) / 100;
        const inserted = (statusData.insertedAmount || 0) / 100;
        const dispensed = (statusData.dispensedAmount || 0) / 100;
        const notDispensed = (statusData.notDispensedAmount || 0) / 100;
        
        // Check if we got a suspicious default value (1000 cents = €10)
        // If the original amount is significantly different, preserve it
        const isSuspiciousDefault = requestedFromResponse === 10 && cashmaticInfo.requested > 10;
        
        // Use the original requested amount if we detect a suspicious default
        // Otherwise, use the response value if it's valid (> 0)
        const requested = isSuspiciousDefault 
          ? cashmaticInfo.requested 
          : (requestedFromResponse > 0 ? requestedFromResponse : cashmaticInfo.requested);
        
        if (isSuspiciousDefault) {
          console.warn(`⚠️ Detected suspicious requestedAmount (${requestedFromResponse}), preserving original amount (${cashmaticInfo.requested})`);
        }
        
        setCashmaticInfo({
          requested,
          inserted,
          dispensed,
          notDispensed,
          state: statusData.state || s.state,
        });

        if (statusData.state === "PAID" || statusData.state === "FINISHED" || statusData.state === "FINISHED_MANUAL" || statusData.state === "COMPLETED") {
          console.log('insertd:' + inserted, " Requested : " + requested, " dispensed " + dispensed, " not Dspensed " + notDispensed);

          if (inserted < requested) return;

          if (inserted > requested && (dispensed > 0 || notDispensed > 0)) {
            const change = inserted - requested;
            if (change > 0) {
              const manualChangeDue = change - dispensed;
              if (manualChangeDue > 0) {
                // Store payment data and show manual change modal
                await storePaymentData('cash', {
                  totalPaid: inserted,
                  cashAmount: inserted,
                  cardAmount: 0,
                  changeDue: change,
                  cashmaticDispensed: dispensed,
                  manualChangeDue: manualChangeDue,
                  state: s.state
                });

                setManualChangeAmount(manualChangeDue);
                setShowManualChangeModal(true);
                setCashmaticPolling(false);
                setCashmaticSessionId(null);
                setShowCashmaticModal(false);
                return;
              }
            }
          } else if (statusData.state === "PAID") {
            return;
          }

          console.log("Finished the Cashmatic ");

          setCashmaticPolling(false);
          const currentSessionId = cashmaticSessionId;
          setCashmaticSessionId(null);

          const manualChangeDue = notDispensed;
          try {
            // Call finish API to close transaction and print receipt on Cashmatic
            console.log("Calling finish API to close Cashmatic transaction... Mosque");
            await ApiService.finishCashmaticPayment(currentSessionId);

            // Store payment data
            await storePaymentData('cash', {
              totalPaid: inserted,
              cashAmount: inserted,
              cardAmount: 0,
              changeDue: inserted - requested,
              cashmaticDispensed: dispensed,
              manualChangeDue: manualChangeDue,
              state: statusData.state
            });

            setToastType("success");
            let message = "Cashmatic Payment completed successfully.";

            if (manualChangeDue > 0) {
              message = `Payment Completed! Please give ${formatAmount(manualChangeDue)} manual change to customer`;
            } else {
              setTimeout(() => {
                handleConfirm();
              }, 2000);
            }

            setToastMessage(message);
            setProcessing(false);

          } catch (error) {
            console.error("Error completing order after Cashmatic payment:", error);
            setToastType("error");
            setToastMessage("Payment successful but failed to complete order.");
            setProcessing(false);
            setShowCashmaticModal(false);
          }
          return;
        }

        if (statusData.state === "CANCELLED" || statusData.state === "ERROR") {
          console.log("Cancelled");
          setCashmaticPolling(false);
          setCashmaticSessionId(null);
          setProcessing(false);
          setErrorModal({
            show: true,
            message: statusData.state === "CANCELLED"
              ? "Cashmatic payment cancelled."
              : "Error during Cashmatic payment."
          });
          return;
        }
      } catch (error) {
        console.error("Cashmatic polling error:", error);
        
        // Extract error message from the error object
        let errorMessage = "Failed to communicate with Cashmatic device.";
        
        // Try to extract error message from various possible locations
        if (error.message) {
          errorMessage = error.message;
          // Check if the message contains useful information
          if (errorMessage.includes('Cashmatic terminal not configured') || 
              errorMessage.includes('Session not found') ||
              errorMessage.includes('not configured')) {
            errorMessage = "Cashmatic terminal not configured. Please configure the Cashmatic terminal in settings.";
          } else if (errorMessage.includes('timeout') || errorMessage.includes('ECONNREFUSED')) {
            errorMessage = "Cannot connect to Cashmatic device. Please check if the device is powered on and connected to the network.";
          }
        } else if (error.error) {
          errorMessage = error.error;
        } else if (typeof error === 'string') {
          errorMessage = error;
        }
        
        // If it's a network/HTTP error, provide specific messages
        if (error.status === 404) {
          errorMessage = "Cashmatic terminal not configured or session not found. Please configure the Cashmatic terminal in settings.";
        } else if (error.status === 500) {
          errorMessage = "Cashmatic device error. Please check if the device is connected and configured correctly.";
        } else if (error.status === 503) {
          errorMessage = "Cashmatic device is not reachable. Please check network connection and device power.";
        }
        
        setCashmaticPolling(false);
        setCashmaticSessionId(null);
        setProcessing(false);
        setToastType("error");
        setToastMessage("Cashmatic communication error: " + errorMessage);
        setShowCashmaticModal(false);
      }
    };

    const intervalId = setInterval(poll, 1000);
    return () => clearInterval(intervalId);
  }, [cashmaticPolling, cashmaticSessionId, amount, formatAmount, storePaymentData, handleConfirm]);

  // Poll Payworld status
  useEffect(() => {
    if (!payworldPolling || !payworldSessionId) return;

    const poll = async () => {
      try {
        const res = await ApiService.getPayworldStatus(payworldSessionId);
        const data = res.data || res;
        if (!data || data.ok === false) return;

        const state = data.state || "IN_PROGRESS";
        const message = data.message || payworldStatus.message;
        const details = data.details || payworldStatus.details;

        setPayworldStatus({
          state,
          message,
          details,
        });

        // Final states
        if (state === "APPROVED" && !payworldFinalizedRef.current) {
          payworldFinalizedRef.current = true;

          const paymentAmount = parseFloat(amount);

          // Store payment data
          await storePaymentData('card', {
            totalPaid: paymentAmount,
            cashAmount: 0,
            cardAmount: paymentAmount,
            changeDue: 0,
            state: state,
            details: details
          });

          setShowPayworldModal(false);
          setPayworldPolling(false);
          setPayworldSessionId(null);
          setProcessing(false);

          setTimeout(() => {
            handleConfirm();
          }, 1500);
        } else if (["DECLINED", "CANCELLED", "ERROR"].includes(state)) {
          setPayworldPolling(false);
          setPayworldSessionId(null);
          setProcessing(false);

          if (state === "CANCELLED") {
            setToastMessage("Payworld payment cancelled.");
          } else if (state === "DECLINED") {
            const declineMessage = details?.error || "Payment declined by terminal.";
            setToastMessage(`Payworld payment declined: ${declineMessage}\n\nFor test transactions, try amounts ≥ €1.00`);
          } else if (state === "ERROR") {
            setErrorModal({
              show: true,
              message: "Error during Payworld payment."
            });
          }

          setShowPayworldModal(false);
        }
      } catch (err) {
        console.error("Payworld polling error:", err);
        setPayworldPolling(false);
        setPayworldSessionId(null);
        setProcessing(false);
        setShowPayworldModal(false);
        setPayworldStatus({
          state: "ERROR",
          message: "Error retrieving Payworld status.",
          details: { error: err.message },
        });
        setErrorModal({
          show: true,
          message: "Error retrieving Payworld status."
        });
      }
    };

    const id = setInterval(poll, 1000);
    return () => clearInterval(id);
  }, [payworldPolling, payworldSessionId, amount, payworldStatus.message, payworldStatus.details, storePaymentData, handleConfirm]);

  // Cashmatic payment handler
  const handleCashmaticPayment = async () => {
    if (processing) return;
    console.log("Cashmatic payment handler called amount : " + amount);
    const paymentAmount = parseFloat(amount);

    if (paymentAmount <= 0) {
      setErrorModal({
        show: true,
        message: "Payment amount must be greater than zero."
      });
      return;
    }

    try {
      setProcessing(true);
      setSelectedMethod('cash');

      setCashmaticInfo({
        requested: paymentAmount,
        inserted: 0,
        dispensed: 0,
        notDispensed: 0,
        state: "IN_PROGRESS",
      });
      setShowCashmaticModal(true);

      const res = await ApiService.startCashmaticPayment({
        amount: Math.round(paymentAmount * 100),
      });

      const data = res.data || res;
      const sessionId = data.sessionId;
      setCashmaticSessionId(sessionId);
      setCashmaticPolling(true);
    } catch (error) {
      console.error("Error starting Cashmatic payment:", error);
      setProcessing(false);
      setShowCashmaticModal(false);
      setErrorModal({
        show: true,
        message: "Failed to start Cashmatic payment."
      });
    }
  };

  // Payworld flow
  const startPayworldFlow = async () => {
    if (processing) return;

    const paymentAmount = parseFloat(amount);

    if (paymentAmount <= 0) {
      setErrorModal({
        show: true,
        message: "Payment amount must be greater than zero."
      });
      return;
    }

    setShowPayworldModal(true);
    setSelectedMethod('card');
    setPayworldStatus({
      state: "IN_PROGRESS",
      message: "Payworld payment started. Connecting to terminal...",
      details: null,
    });
    payworldFinalizedRef.current = false;

    try {
      setProcessing(true);

      const res = await ApiService.startPayworldPayment({
        amount: paymentAmount,
      });

      const data = res || {};
      const sessionId = data.sessionId || (data.data && data.data.sessionId);

      if (!sessionId) {
        throw new Error("No Payworld sessionId received from server.");
      }

      setPayworldSessionId(sessionId);
      setPayworldPolling(true);

      setPayworldStatus((prev) => ({
        ...prev,
        message: "Connection established. Follow the instructions on the terminal...",
      }));
    } catch (err) {
      console.error("Payworld start error:", err);
      setPayworldStatus({
        state: "ERROR",
        message: "Payment could not be started. Check settings / connection.",
        details: { error: err.message },
      });
      setShowPayworldModal(false);
      setProcessing(false);
      setErrorModal({
        show: true,
        message: "Payworld payment could not be started."
      });
    }
  };

  const handlePayworldPayment = () => {
    startPayworldFlow();
  };

  const handleMethodSelect = async (method) => {
    if (method === 'cash') {
      await handleCashmaticPayment();
    } else if (method === 'card') {
      handlePayworldPayment();
    }
  };

  // Cancel Cashmatic payment
  const handleCancelCashmatic = async () => {
    if (!cashmaticSessionId) {
      setToastType("error");
      setToastMessage("No active Cashmatic session to cancel.");
      setProcessing(false);
      setCashmaticPolling(false);
      return;
    }

    try {
      console.log("Cancelling Cashmatic payment...");

      const res = await ApiService.cancelCashmatic(cashmaticSessionId);
      const ok = (res && (res.success === true || res.ok === true)) || !res;

      if (!ok) {
        console.warn('Cashmatic cancel returned unexpected response:', res);
        setToastType("error");
        setToastMessage("Failed to cancel Cashmatic payment.");
        return;
      }

      setCashmaticInfo(prev => ({ ...prev, state: "CANCELLED" }));
      setCashmaticPolling(false);
      setCashmaticSessionId(null);
      setProcessing(false);

      setToastType("success");
      setToastMessage("Cashmatic payment cancelled successfully.");

      setTimeout(() => setShowCashmaticModal(false), 1200);
    } catch (error) {
      console.error("Error cancelling Cashmatic payment:", error);
      setToastType("error");
      setToastMessage("Failed to cancel Cashmatic payment.");
      setProcessing(false);
      setCashmaticPolling(false);
    }
  };

  // Cancel Payworld payment
  const handleAbortPayworld = async () => {
    if (!payworldSessionId) {
      setPayworldPolling(false);
      setPayworldSessionId(null);
      setProcessing(false);
      setPayworldStatus({
        state: "ERROR",
        message: "No active Payworld session to cancel.",
        details: null,
      });
      setShowPayworldModal(false);
      return;
    }

    setPayworldStatus({
      state: "IN_PROGRESS",
      message: "Payment is being cancelled on the terminal...",
      details: null,
    });

    try {
      const res = await ApiService.cancelPayworldPayment(payworldSessionId);
      console.log("cancelPayworldPayment result:", res);

      const ok = (res && (res.success === true || res.ok === true)) || !res;

      if (!ok) {
        console.warn('Payworld cancel returned unexpected response:', res);
        setPayworldPolling(false);
        setPayworldSessionId(null);
        setProcessing(false);
        setPayworldStatus({ state: "ERROR", message: "Failed to cancel Payworld payment.", details: res });
        setToastType("error");
        setToastMessage("Failed to cancel Payworld payment.");
        setShowPayworldModal(false);
        return;
      }

      setPayworldStatus({ state: "CANCELLED", message: "Payworld payment cancelled on the terminal.", details: null });
      setPayworldPolling(false);
      setPayworldSessionId(null);
      setProcessing(false);
      setToastType("success");
      setToastMessage("Payworld payment cancelled.");
      setShowPayworldModal(false);
    } catch (err) {
      console.error("Error cancelling Payworld:", err);
      setPayworldStatus({
        state: "ERROR",
        message: "Failed to cancel on terminal.",
        details: { error: err.message },
      });
      setPayworldPolling(false);
      setPayworldSessionId(null);
      setProcessing(false);
    }
  };

  const handleGoBack = () => {
    // Check if we have rentDateTime in localStorage (indicates we came from rent-datetime page)
    const rentDT = localStorage.getItem('rentDateTime');
    if (paymentType?.id === 'rent' || rentDT) {
      navigate('/mosque/rent-datetime');
    } else {
      navigate('/mosque/amount-entry');
    }
  };

  // Test function to skip payment and test printer
  const handleTestPrint = () => {
    const testTransactionId = `TEST-${Date.now()}`;
    localStorage.setItem('transactionId', testTransactionId);
    localStorage.setItem('paymentMethod', 'cash');
    console.log('Test mode: Skipping payment, going to ticket-selection...');
    navigate('/mosque/ticket-selection');
  };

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
                disabled={processing}
              >
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
              </button>

              <div className="flex-1 text-center">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-pos-text-primary">
                  Payment Method
                </h1>
              </div>

              <div className="w-[48px]" />
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-hidden pb-4">
          <div className="w-[70%] mx-auto border-2 border-pos-border-primary rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-5 border-2 border-pos-border-secondary rounded-2xl m-5 bg-pos-bg-secondary">
              <div className="h-full flex flex-col">
                <div className="flex-1 flex flex-col overflow-hidden space-y-6">
                  {loading ? (
                    <>
                      {/* Payment Summary Card Skeleton */}
                      <div className="bg-pos-bg-primary border-2 border-pos-border-primary rounded-2xl shadow-xl p-6">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <Skeleton variant="text" width="40%" className="mb-2" />
                            <Skeleton variant="title" width="60%" />
                          </div>
                          <div className="flex-1 text-right space-y-2">
                            <Skeleton variant="heading" width="50%" className="ml-auto" />
                            <Skeleton variant="text" width="40%" className="ml-auto" />
                            <Skeleton variant="text" width="35%" className="ml-auto" />
                          </div>
                        </div>
                      </div>

                      {/* Payment Method Buttons Skeleton */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {Array.from({ length: 2 }).map((_, index) => (
                          <div
                            key={index}
                            className="bg-pos-bg-primary border-2 border-pos-border-primary rounded-2xl shadow-lg p-6"
                          >
                            <div className="text-center mb-4">
                              <Skeleton variant="heading" width="60%" className="mx-auto" />
                            </div>
                            <div className="flex justify-center">
                              <Skeleton variant="image" width="200px" height="150px" className="rounded-2xl" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Payment Summary Card */}
                      <div className="bg-pos-bg-primary border-2 border-pos-border-primary rounded-2xl shadow-xl p-6">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="text-lg text-pos-text-secondary mb-2">Payment Amount</div>
                            <div className="text-4xl sm:text-5xl font-bold text-pos-text-primary">€ {amount}</div>
                          </div>
                          <div className="flex-1 text-right space-y-2">
                            {paymentType && paymentType.id === 'sadaka' ? (
                              <>
                                <div className="text-lg text-pos-text-primary">
                                  {sadakaType === 'named' ? 'Sadaka by Name' : 'Sadaka Anonymous'}
                                </div>
                                {sadakaType === 'named' && memberInfo && (
                                  <div className="text-base text-pos-text-secondary">
                                    {memberInfo.fullName}
                                  </div>
                                )}
                                {sadakaGoal && (
                                  <div className="text-base text-pos-text-secondary">
                                    Goal: {sadakaGoal.titleEn}
                                  </div>
                                )}
                              </>
                            ) : paymentType && paymentType.id === 'rent' ? (
                              <>
                                <div className="text-lg text-pos-text-primary">Rent Space / Kitchen</div>
                                {memberInfo && (
                                  <div className="text-base text-pos-text-secondary">
                                    {memberInfo.fullName}
                                  </div>
                                )}
                                {rentDateTime && (
                                  <div className="text-sm text-pos-text-secondary">
                                    {rentDateTime.startDate} {rentDateTime.startTime} - {rentDateTime.endDate} {rentDateTime.endTime}
                                  </div>
                                )}
                              </>
                            ) : (
                              <>
                                <div className="text-lg text-pos-text-primary">
                                  {paymentType ? paymentType.titleEn : 'Payment'}
                                </div>
                                {memberInfo && (
                                  <div className="text-base text-pos-text-secondary">
                                    {memberInfo.fullName}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Payment Method Buttons */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {/* Cash Payment Button */}
                        <button
                          type="button"
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleMethodSelect('cash'); }}
                          disabled={processing}
                          className="bg-pos-bg-primary border-2 border-pos-border-primary rounded-2xl shadow-lg hover:border-pos-interactive-hover transition-all p-6 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <div className="text-center mb-4">
                            <div className="text-center text-2xl sm:text-3xl text-pos-text-secondary">
                              <span>Cashmatic</span>
                            </div>
                          </div>
                          <div className="flex justify-center">
                            <img
                              src={getImagePath("/icon kiosk/cash.png")}
                              alt="Cash Payment"
                              className="rounded-2xl max-w-full h-auto"
                            />
                          </div>
                        </button>

                        {/* Card Payment Button */}
                        <button
                          type="button"
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleMethodSelect('card'); }}
                          disabled={processing}
                          className="bg-pos-bg-primary border-2 border-pos-border-primary rounded-2xl shadow-lg hover:border-pos-interactive-hover transition-all p-6 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <div className="text-center mb-4">
                            <div className="text-center text-2xl sm:text-3xl text-pos-text-secondary">
                              <span>Payworld</span>
                            </div>
                          </div>
                          <div className="flex justify-center">
                            <img
                              src={getImagePath("/icon kiosk/bancontact.png")}
                              alt="Card Payment"
                              className="rounded-2xl max-w-full h-auto"
                            />
                          </div>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Cashmatic Modal */}
      {showCashmaticModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70 backdrop-blur-sm">
          <div className="bg-pos-bg-primary border-4 border-pos-border-primary rounded-3xl shadow-2xl w-full max-w-2xl mx-8">

            <div className="px-8 py-2 border-b-2 border-pos-border-primary">
              <h2 className="text-3xl font-bold text-pos-text-primary text-center">
                Cash Payment in Progress
              </h2>
            </div>

            <div className="px-8 py-2">
              <div className="mb-4 text-center">
                <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-pos-interactive-primary mb-4">
                  {(cashmaticInfo.state === "IN_PROGRESS" || cashmaticInfo.state === "PAID") && (
                    <svg className="w-12 h-12 text-pos-text-primary animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  )}
                  {cashmaticInfo.state === "FINISHED" && (
                    <svg className="w-12 h-12 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  )}
                  {cashmaticInfo.state === "FINISHED_MANUAL" && (
                    <svg className="w-12 h-12 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                    </svg>
                  )}
                  {(cashmaticInfo.state === "CANCELLED" || cashmaticInfo.state === "ERROR") && (
                    <svg className="w-12 h-12 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
                <div className="text-2xl font-semibold text-pos-text-primary">
                  {cashmaticInfo.state === "IDLE"
                    ? "Ready for next customer"
                    : cashmaticInfo.state === "RUNNING" || cashmaticInfo.state === "IN_PROGRESS"
                      ? "Insert cash into the machine"
                      : cashmaticInfo.state === "PAID"
                        ? "Processing change..."
                        : cashmaticInfo.state === "FINISHED_MANUAL"
                          ? "Please provide manual change"
                          : cashmaticInfo.state === "FINISHED"
                            ? "Payment completed successfully"
                            : cashmaticInfo.state === "CANCELLED"
                              ? "Payment cancelled"
                              : cashmaticInfo.state === "ERROR" || cashmaticInfo.state === "FAILED"
                                ? "Error - Please check machine"
                                : "Processing..."}
                </div>
              </div>

              <div className="space-y-2 bg-pos-bg-secondary rounded-2xl p-4 border-2 border-pos-border-primary">
                <div className="flex justify-between items-center py-3 border-b border-pos-border-primary">
                  <span className="text-xl text-pos-text-secondary">Amount Due</span>
                  <span className="text-3xl font-bold text-pos-text-primary">€ {formatAmount(cashmaticInfo?.requested)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-pos-border-primary">
                  <span className="text-xl text-pos-text-secondary">Cash Inserted</span>
                  <span className="text-3xl font-bold text-green-600">€ {formatAmount(cashmaticInfo?.inserted)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-pos-border-primary">
                  <span className="text-xl text-pos-text-secondary">Change Due</span>
                  <span className="text-3xl font-bold text-pos-text-primary">
                    € {formatAmount(Math.max((cashmaticInfo?.inserted ?? 0) - (cashmaticInfo?.requested ?? 0), 0))}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-pos-border-primary">
                  <span className="text-xl text-pos-text-secondary">Change Dispensed</span>
                  <span className="text-2xl font-semibold text-pos-text-primary">€ {formatAmount(cashmaticInfo?.dispensed)}</span>
                </div>
                {cashmaticInfo?.notDispensed > 0 && (
                  <div className="flex justify-between items-center py-2 bg-yellow-500 bg-opacity-10 rounded-xl px-4">
                    <span className="text-xl text-yellow-600 font-semibold">Manual Change Required</span>
                    <span className="text-3xl font-bold text-yellow-600">€ {formatAmount(cashmaticInfo?.notDispensed)}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="px-8 pb-8">
              <div className="flex gap-4">
                {(cashmaticInfo.state !== "PAID") && (
                  <button
                    type="button"
                    onClick={handleCancelCashmatic}
                    className="w-full px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold transition-colors shadow-md hover:shadow-lg"
                  >
                    Cancel Payment
                  </button>
                )}

                {(cashmaticInfo.state === "FINISHED" ||
                  cashmaticInfo.state === "FINISHED_MANUAL" ||
                  cashmaticInfo.state === "CANCELLED" ||
                  cashmaticInfo.state === "ERROR") && (
                    <button
                      type="button"
                      onClick={() => setShowCashmaticModal(false)}
                      className="w-full px-6 py-3 bg-pos-bg-secondary border-2 border-pos-border-primary hover:bg-pos-bg-primary text-pos-text-primary rounded-xl font-semibold transition-colors shadow-md hover:shadow-lg"
                    >
                      Close
                    </button>
                  )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payworld Modal */}
      {showPayworldModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70 backdrop-blur-sm">
          <div className="bg-pos-bg-primary border-4 border-pos-border-primary rounded-3xl shadow-2xl w-full max-w-2xl mx-8">

            <div className="px-8 py-3 border-b-2 border-pos-border-primary">
              <h2 className="text-2xl font-bold text-pos-text-primary text-center">
                Card Payment
              </h2>
            </div>

            <div className="px-8 py-4">
              <div className="mb-4 text-center">
                <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-pos-interactive-primary mb-2">
                  {payworldStatus.state === "IN_PROGRESS" && (
                    <svg className="w-12 h-12 text-pos-text-primary animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                  )}
                  {payworldStatus.state === "APPROVED" && (
                    <svg className="w-12 h-12 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  )}
                  {payworldStatus.state === "DECLINED" && (
                    <svg className="w-12 h-12 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  )}
                  {payworldStatus.state === "CANCELLED" && (
                    <svg className="w-12 h-12 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  )}
                  {payworldStatus.state === "ERROR" && (
                    <svg className="w-12 h-12 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
                <div className="text-2xl font-semibold text-pos-text-primary mb-2">
                  {payworldStatus.state === "IN_PROGRESS"
                    ? "Follow instructions on terminal"
                    : payworldStatus.state === "APPROVED"
                      ? "Payment approved"
                      : payworldStatus.state === "DECLINED"
                        ? "Payment declined"
                        : payworldStatus.state === "CANCELLED"
                          ? "Payment cancelled"
                          : payworldStatus.state === "ERROR"
                            ? "Payment error"
                            : "Ready"}
                </div>
                {payworldStatus.message && (
                  <div className="text-lg text-pos-text-secondary max-w-md mx-auto">
                    {payworldStatus.message}
                  </div>
                )}
              </div>

              <div className="bg-pos-bg-secondary rounded-2xl px-6 py-2 border-2 border-pos-border-primary">
                <div className="flex justify-between items-center">
                  <span className="text-xl text-pos-text-secondary">Payment Amount</span>
                  <span className="text-4xl font-bold text-pos-text-primary">€ {formatAmount(parseFloat(amount))}</span>
                </div>
              </div>

              {payworldStatus.state === "IN_PROGRESS" && (
                <div className="mt-3 bg-blue-500 bg-opacity-10 rounded-2xl px-6 py-3 border-2 border-blue-500">
                  <div className="flex items-start gap-4">
                    <svg className="w-8 h-8 text-blue-500 flex-shrink-0 mt-1" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                    </svg>
                    <div className="flex-1">
                      <div className="text-lg font-semibold text-blue-600 mb-2">Please use the card terminal</div>
                      <div className="text-base text-pos-text-secondary">
                        Insert, tap, or swipe your card on the payment terminal and follow the on-screen instructions.
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-8 pb-8">
              <div className="flex gap-4">
                {payworldStatus.state === "IN_PROGRESS" && (
                  <button
                    type="button"
                    onClick={handleAbortPayworld}
                    className="w-full px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold transition-colors shadow-md hover:shadow-lg"
                  >
                    Cancel Payment
                  </button>
                )}

                {(payworldStatus.state === "APPROVED" ||
                  payworldStatus.state === "DECLINED" ||
                  payworldStatus.state === "CANCELLED" ||
                  payworldStatus.state === "ERROR") && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowPayworldModal(false);
                        setPayworldStatus({
                          state: "IDLE",
                          message: "",
                          details: null,
                        });
                      }}
                      className="w-full px-6 py-3 bg-pos-bg-secondary border-2 border-pos-border-primary hover:bg-pos-bg-primary text-pos-text-primary rounded-xl font-semibold transition-colors shadow-md hover:shadow-lg"
                    >
                      Close
                    </button>
                  )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Change Modal */}
      {showManualChangeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70 backdrop-blur-sm">
          <div className="bg-pos-bg-primary border-4 border-pos-border-primary rounded-3xl shadow-2xl w-full max-w-2xl mx-8">
            <div className="px-8 py-6 border-b-2 border-pos-border-primary">
              <h2 className="text-3xl font-bold text-pos-text-primary text-center">
                Manual Change Required
              </h2>
            </div>

            <div className="px-8 py-6">
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-yellow-500 mb-4">
                  <svg className="w-12 h-12 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="text-2xl font-semibold text-pos-text-primary mb-4">
                  Please provide manual change to customer
                </div>
              </div>

              <div className="bg-yellow-500 bg-opacity-10 rounded-2xl p-6 border-2 border-yellow-500 mb-6">
                <div className="flex justify-between items-center">
                  <span className="text-2xl font-semibold text-yellow-600">Change Due:</span>
                  <span className="text-4xl font-bold text-yellow-600">€ {formatAmount(manualChangeAmount)}</span>
                </div>
              </div>

              <div className="text-lg text-pos-text-secondary text-center">
                After providing the change to the customer, click "Confirm" to print the receipt and complete the transaction.
              </div>
            </div>

            <div className="px-8 pb-8">
              <button
                type="button"
                onClick={handleManualChangeConfirm}
                className="w-full px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold transition-colors shadow-md hover:shadow-lg"
              >
                Confirm Change Given
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className={`fixed top-8 left-1/2 transform -translate-x-1/2 z-50 px-6 py-4 rounded-lg shadow-lg ${toastType === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
          }`}>
          <div className="flex items-center gap-3">
            {toastType === 'success' ? (
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            )}
            <span className="text-lg font-medium">{toastMessage}</span>
            <button
              onClick={() => setToastMessage("")}
              className="ml-4 text-white hover:text-gray-200"
              type="button"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Error Modal */}
      {errorModal.show && (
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
                onClick={() => setErrorModal({ show: false, message: "" })}
                className="p-2 hover:bg-pos-bg-primary rounded-lg transition-colors"
              >
                <svg className="w-6 h-6 text-pos-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6">
              <p className="text-lg text-pos-text-primary">{errorModal.message}</p>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-4 p-6 border-t-2 border-pos-border-primary">
              <button
                onClick={() => setErrorModal({ show: false, message: "" })}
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

export default PaymentMethodPage;
