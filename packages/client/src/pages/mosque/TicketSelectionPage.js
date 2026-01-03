import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import API_BASE_URL from '../../config/api';
import Skeleton from '../../components/Skeleton';
import { getImagePath } from '../../utils/imagePath';

const API_URL = API_BASE_URL;

/**
 * TicketSelectionPage - A page for selecting how to receive the ticket/receipt
 * Options: Print ticket or No ticket
 */
const TicketSelectionPage = () => {
  const navigate = useNavigate();
  const [selectedOption, setSelectedOption] = useState(null);
  const [printing, setPrinting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState("error");

  // Load data from localStorage
  useEffect(() => {
    // Simulate loading
    setTimeout(() => {
      setLoading(false);
    }, 300);
  }, []);

  // Auto-dismiss toast after 3.5 seconds
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => {
        setToastMessage("");
      }, 3500); // 3.5 seconds

      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const handleGoBack = () => {
    navigate('/mosque/payment-method');
  };

  const handleOptionSelect = async (option) => {
    setSelectedOption(option);

    // Store the ticket option
    localStorage.setItem('ticketOption', option);

    // Navigate based on selection
    if (option === 'print') {
      // Print receipt before completing
      await handlePrintReceipt();
    } else if (option === 'no-ticket') {
      // Complete the transaction and go back to mosque payment screen
      handleComplete();
    }
  };

  const handlePrintReceipt = async () => {
    setPrinting(true);

    try {
      // Get stored payment data
      const transactionId = localStorage.getItem('transactionId');
      const paymentMethod = localStorage.getItem('paymentMethod');
      const amount = localStorage.getItem('paymentAmount');
      const memberStr = localStorage.getItem('selectedMember');
      const paymentTypeStr = localStorage.getItem('mosquePaymentType');
      const sadakaGoalStr = localStorage.getItem('sadakaGoal');
      const sadakaType = localStorage.getItem('sadakaType');
      const rentDateTimeStr = localStorage.getItem('rentDateTime');

      const member = memberStr ? JSON.parse(memberStr) : null;
      const paymentType = paymentTypeStr ? JSON.parse(paymentTypeStr) : null;
      const sadakaGoal = sadakaGoalStr ? JSON.parse(sadakaGoalStr) : null;
      const rentDateTime = rentDateTimeStr ? JSON.parse(rentDateTimeStr) : null;

      // Get receipt printer (printer with type 'receipt' or first available printer)
      const printersResponse = await fetch(`${API_URL}/printers`);
      const printersData = await printersResponse.json();
      
      // Handle different response formats
      let printers = [];
      if (Array.isArray(printersData)) {
        printers = printersData;
      } else if (printersData && Array.isArray(printersData.data)) {
        printers = printersData.data;
      } else if (printersData && printersData.data && typeof printersData.data === 'object') {
        // If data is an object, try to extract array from it
        printers = Object.values(printersData.data).find(val => Array.isArray(val)) || [];
      }

      // Ensure printers is an array before using find
      if (!Array.isArray(printers)) {
        console.error('Printers response is not an array:', printers);
        printers = [];
      }

      // Find receipt printer
      const receiptPrinter = printers.length > 0 
        ? (printers.find(p => p.printer_type === 'receipt') || printers[0])
        : null;

      if (!receiptPrinter) {
        setToastType("error");
        setToastMessage('No printer configured. Please configure a printer in settings.');
        setPrinting(false);
        // Don't navigate on error - stay on page so user can try again
        return;
      }

      // Prepare order data for receipt
      let itemDescription = paymentType?.titleEn || 'Payment';
      let itemNotes = '';

      // Add specific details based on payment type
      if (paymentType?.id === 'sadaka') {
        itemDescription = sadakaType === 'named' ? 'Named Sadaka' : 'Anonymous Sadaka';
        itemNotes = sadakaGoal ? `Goal: ${sadakaGoal.titleEn}` : 'Goal: General';
      } else if (paymentType?.id === 'rent' && rentDateTime) {
        itemDescription = 'Rent Space / Kitchen';
        itemNotes = `From: ${rentDateTime.startDate} ${rentDateTime.startTime} To: ${rentDateTime.endDate} ${rentDateTime.endTime}`;
      } else if (paymentType?.id === 'membership') {
        itemDescription = 'Membership Fee';
      }

      const paymentAmount = parseFloat(amount) || 0;

      // Build payment type description for receipt header
      let paymentTypeDescription = paymentType?.titleEn || 'Payment';
      if (paymentType?.id === 'sadaka') {
        paymentTypeDescription = sadakaType === 'named' ? 'Named Sadaka' : 'Anonymous Sadaka';
        if (sadakaGoal) {
          paymentTypeDescription += ` - ${sadakaGoal.titleEn}`;
        }
      } else if (paymentType?.id === 'rent') {
        paymentTypeDescription = 'Rent Space / Kitchen';
        if (rentDateTime) {
          paymentTypeDescription += ` (${rentDateTime.startDate} ${rentDateTime.startTime})`;
        }
      } else if (paymentType?.id === 'membership') {
        paymentTypeDescription = 'Membership Fee';
      }

      const orderData = {
        id: transactionId,
        transaction_id: transactionId,
        created_at: new Date().toISOString(),
        payment_method: paymentMethod === 'cash' ? 'Cashmatic' : paymentMethod === 'card' ? 'Bancontact' : 'Unknown',
        payment_type: paymentTypeDescription, // Add payment type for receipt
        member_name: member ? member.fullName : 'Anonymous',
        member_id: member?.id || null,
        discount: 0,
        tax: 0,
        sub_total: paymentAmount,
        total: paymentAmount,
        items: [
          {
            name: itemDescription,
            qty: 1,
            quantity: 1,
            price: paymentAmount,
            total: paymentAmount,
            notes: itemNotes || null
          }
        ]
      };

      console.log('📄 Sending print request:', {
        printer_id: receiptPrinter.id,
        printer_name: receiptPrinter.name,
        order_data: orderData
      });

      // Send print request
      const printResponse = await fetch(`${API_URL}/printers/print-receipt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          printer_id: receiptPrinter.id,
          order_data: orderData
        })
      });

      // Check if response is ok
      if (!printResponse.ok) {
        const errorText = await printResponse.text();
        let errorData;
        try {
          errorData = JSON.parse(errorText);
        } catch (e) {
          errorData = { error: errorText || `HTTP ${printResponse.status}` };
        }
        throw new Error(errorData.error || errorData.message || `Print failed with status ${printResponse.status}`);
      }

      const printResult = await printResponse.json();

      if (printResult.success) {
        console.log('✅ Receipt printed successfully');
        setToastType("success");
        setToastMessage('Receipt printed successfully!');
        setPrinting(false);
        // Only navigate on success - show success toast for 2 seconds before navigating
        setTimeout(() => {
          handleComplete();
        }, 2000);
      } else {
        console.error('❌ Print failed:', printResult.error || printResult.message);
        setToastType("error");
        setToastMessage(`Print failed: ${printResult.error || printResult.message || 'Unknown error'}`);
        setPrinting(false);
        // Don't navigate on error - stay on page so user can try again
      }
    } catch (error) {
      console.error('Print error:', error);
      setToastType("error");
      setToastMessage(`Failed to print receipt: ${error.message || 'Please try again.'}`);
      setPrinting(false);
      // Don't navigate on error - stay on page so user can try again
    }
  };

  const handleComplete = () => {
    // Clear the stored data
    localStorage.removeItem('selectedMember');
    localStorage.removeItem('paymentAmount');
    localStorage.removeItem('paymentMethod');
    localStorage.removeItem('ticketOption');
    localStorage.removeItem('transactionId');
    localStorage.removeItem('paymentData');
    localStorage.removeItem('mosquePaymentType');
    localStorage.removeItem('sadakaGoal');
    localStorage.removeItem('sadakaType');
    localStorage.removeItem('rentDateTime');

    // Navigate back to mosque payment screen
    navigate('/mosque-payment');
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
                disabled={printing}
              >
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
              </button>

              <div className="flex-1 text-center">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-pos-text-primary">
                  Ticket Options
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
                      {/* Ticket Options Skeleton */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {Array.from({ length: 2 }).map((_, index) => (
                          <div
                            key={index}
                            className="bg-pos-bg-primary border-2 border-pos-border-primary rounded-2xl shadow-lg p-6"
                          >
                            <div className="text-center mb-4">
                              <Skeleton variant="heading" width="60%" className="mx-auto" />
                            </div>
                            <div className="flex justify-center mb-4">
                              <Skeleton variant="image" width="120px" height="120px" className="rounded-2xl" />
                            </div>
                            <div className="text-center">
                              <Skeleton variant="text" width="80%" className="mx-auto" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Ticket Options */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {/* Print Ticket */}
                        <button
                          onClick={() => handleOptionSelect('print')}
                          disabled={printing}
                          className={`
                            relative bg-pos-bg-primary border-2 rounded-2xl shadow-lg p-6
                            transition-all duration-200
                            ${selectedOption === 'print'
                              ? 'border-pos-interactive-hover shadow-xl scale-[1.02]'
                              : 'border-pos-border-primary'
                            }
                            hover:border-pos-interactive-hover hover:shadow-xl
                            disabled:opacity-40 disabled:cursor-not-allowed
                            active:scale-[0.98]
                          `}
                        >
                          {/* Icon */}
                          <div className="mb-4 flex justify-center">
                            <svg className="w-24 h-24 text-pos-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                            </svg>
                          </div>

                          {/* Text Content */}
                          <div className="space-y-2 text-center">
                            <div className="text-2xl sm:text-3xl font-bold text-pos-text-primary">
                              {printing ? 'Printing...' : 'Print Ticket'}
                            </div>
                            <div className="text-lg text-pos-text-secondary">
                              Print receipt
                            </div>
                          </div>

                          {/* Selected Indicator */}
                          {selectedOption === 'print' && (
                            <div className="absolute top-4 right-4">
                              <div className="w-8 h-8 bg-pos-interactive-hover rounded-full flex items-center justify-center">
                                <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                            </div>
                          )}
                        </button>

                        {/* No Ticket */}
                        <button
                          onClick={() => handleOptionSelect('no-ticket')}
                          disabled={printing}
                          className={`
                            relative bg-pos-bg-primary border-2 rounded-2xl shadow-lg p-6
                            transition-all duration-200
                            ${selectedOption === 'no-ticket'
                              ? 'border-pos-interactive-hover shadow-xl scale-[1.02]'
                              : 'border-pos-border-primary'
                            }
                            hover:border-pos-interactive-hover hover:shadow-xl
                            disabled:opacity-40 disabled:cursor-not-allowed
                            active:scale-[0.98]
                          `}
                        >
                          {/* Icon */}
                          <div className="mb-4 flex justify-center">
                            <svg className="w-24 h-24 text-pos-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728L5.636 5.636" />
                            </svg>
                          </div>

                          {/* Text Content */}
                          <div className="space-y-2 text-center">
                            <div className="text-2xl sm:text-3xl font-bold text-pos-text-primary">
                              No Ticket
                            </div>
                            <div className="text-lg text-pos-text-secondary">
                              No receipt
                            </div>
                          </div>

                          {/* Selected Indicator */}
                          {selectedOption === 'no-ticket' && (
                            <div className="absolute top-4 right-4">
                              <div className="w-8 h-8 bg-pos-interactive-hover rounded-full flex items-center justify-center">
                                <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                            </div>
                          )}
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

      {/* Toast Notification */}
      {toastMessage && (
        <div className={`fixed top-8 left-1/2 transform -translate-x-1/2 z-50 px-6 py-4 rounded-xl shadow-2xl ${
          toastType === "success" ? "bg-green-600" : "bg-red-600"
        }`}>
          <div className="flex items-center gap-3">
            {toastType === "success" ? (
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            )}
            <span className="text-lg font-medium text-white">{toastMessage}</span>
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
    </div>
  );
};

export default TicketSelectionPage;
