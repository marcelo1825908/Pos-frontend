import { useState, useEffect, useRef } from 'react';
import ApiService from '../../services/api';
import Toast from '../Toast';
import VirtualKeyboard from '../VirtualKeyboard';
import { SkeletonTable } from '../Skeleton';

const MemberManager = () => {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [memberToDelete, setMemberToDelete] = useState(null);
  const [formData, setFormData] = useState({
    member_id: '',
    full_name: '',
    phone: ''
  });
  const [errors, setErrors] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [activeField, setActiveField] = useState(null);
  const [keyboardPosition, setKeyboardPosition] = useState({ top: 0, left: 0, width: 0 });
  const inputRefs = {
    member_id: useRef(null),
    full_name: useRef(null),
    phone: useRef(null)
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  // Update keyboard position on scroll/resize
  useEffect(() => {
    if (!activeField || !inputRefs[activeField]?.current) return;

    const updatePosition = () => {
      const input = inputRefs[activeField].current;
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

  const fetchMembers = async () => {
    try {
      setLoading(true);
      const response = await ApiService.getMembers();
      // Ensure response is an array
      const membersArray = Array.isArray(response) ? response : 
                          Array.isArray(response?.data) ? response.data : [];
      setMembers(membersArray);
    } catch (error) {
      console.error('Error fetching members:', error);
      setMembers([]); // Set empty array on error
      setToast({ show: true, message: 'Failed to load members', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Full name is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      if (editingMember) {
        await ApiService.updateMember(editingMember.id, formData);
        setToast({ show: true, message: 'Member updated successfully', type: 'success' });
      } else {
        await ApiService.createMember(formData);
        setToast({ show: true, message: 'Member created successfully', type: 'success' });
      }
      fetchMembers();
      handleCloseForm();
    } catch (error) {
      console.error('Error saving member:', error);
      setToast({ show: true, message: error.message || 'Failed to save member', type: 'error' });
    }
  };

  const handleEdit = (member) => {
    setEditingMember(member);
    setFormData({
      member_id: member.member_id || '',
      full_name: member.full_name || '',
      phone: member.phone || ''
    });
    setShowForm(true);
  };

  const handleDeleteClick = (member) => {
    setMemberToDelete(member);
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    if (!memberToDelete) return;

    try {
      await ApiService.deleteMember(memberToDelete.id);
      setShowDeleteModal(false);
      setMemberToDelete(null);
      setToast({ show: true, message: 'Member deleted successfully', type: 'success' });
      fetchMembers();
    } catch (error) {
      console.error('Error deleting member:', error);
      setToast({ show: true, message: 'Failed to delete member', type: 'error' });
    }
  };

  const handleDeleteCancel = () => {
    setShowDeleteModal(false);
    setMemberToDelete(null);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingMember(null);
    setFormData({
      member_id: '',
      full_name: '',
      phone: ''
    });
    setErrors({});
    setActiveField(null);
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

  const handleKeypadChange = (newValue) => {
    if (activeField) {
      setFormData(prev => ({
        ...prev,
        [activeField]: newValue
      }));
    }
  };

  const handleKeypadInput = (digit) => {
    if (activeField) {
      const currentValue = formData[activeField] || '';
      setFormData(prev => ({
        ...prev,
        [activeField]: currentValue + digit
      }));
    }
  };

  const handleKeypadBackspace = () => {
    if (activeField) {
      const currentValue = formData[activeField] || '';
      setFormData(prev => ({
        ...prev,
        [activeField]: currentValue.slice(0, -1)
      }));
    }
  };

  const handleKeypadClear = () => {
    if (activeField) {
      setFormData(prev => ({
        ...prev,
        [activeField]: ''
      }));
    }
  };

  const handleAddNew = async () => {
    try {
      const response = await ApiService.getNextMemberId();
      setFormData(prev => ({ ...prev, member_id: response.nextMemberId || '' }));
    } catch (error) {
      console.error('Error fetching next member ID:', error);
    }
    setShowForm(true);
  };

  const filteredMembers = Array.isArray(members) ? members.filter(member =>
    member.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    member.member_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    member.phone?.includes(searchQuery)
  ) : [];

  // Reset to page 1 when search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Calculate pagination
  const totalPages = Math.ceil(filteredMembers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedMembers = filteredMembers.slice(startIndex, endIndex);

  const handlePageChange = (page) => {
    setCurrentPage(page);
    // Scroll to top of table
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrevious = () => {
    if (currentPage > 1) {
      handlePageChange(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (currentPage < totalPages) {
      handlePageChange(currentPage + 1);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-pos-text-primary">Member Management</h2>
        <button
          onClick={handleAddNew}
          className="w-full sm:w-auto p-1 sm:p-2 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-all duration-200 flex items-center justify-center shadow-md hover:shadow-lg"
          title="Add New Member"
        >
          <svg className="w-6 h-6 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
        </button>
      </div>

      {/* Search */}
      <div className="bg-pos-bg-secondary rounded-lg py-2">
        <input
          type="text"
          placeholder="Search by name, ID, or phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full px-4 py-3 sm:px-4 sm:py-2 bg-pos-bg-primary border-2 border-pos-border-secondary rounded-xl text-lg sm:text-xl text-pos-text-primary focus:outline-none focus:border-pos-interactive-primary"
        />
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-pos-bg-secondary rounded-xl p-4 sm:p-5 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <h3 className="text-lg sm:text-xl font-bold text-pos-text-primary">
                {editingMember ? 'Edit Member' : 'Add New Member'}
              </h3>
              <button
                onClick={handleCloseForm}
                className="text-pos-text-muted hover:text-pos-text-primary text-2xl sm:text-3xl leading-none"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
              <div>
                <label className="block text-base sm:text-lg font-bold text-pos-text-primary mb-1.5 sm:mb-2">
                  Member ID
                </label>
                <input
                  ref={inputRefs.member_id}
                  type="text"
                  name="member_id"
                  value={formData.member_id}
                  readOnly
                  disabled
                  className="w-full px-3 py-2 sm:px-4 sm:py-2.5 bg-gray-700 cursor-not-allowed opacity-60 border-2 border-pos-border-secondary rounded-xl text-base sm:text-lg text-pos-text-primary"
                />
              </div>

              <div>
                <label className="block text-base sm:text-lg font-bold text-pos-text-primary mb-1.5 sm:mb-2">
                  Full Name *
                </label>
                <input
                  ref={inputRefs.full_name}
                  type="text"
                  name="full_name"
                  value={formData.full_name}
                  onChange={handleInputChange}
                  onFocus={(e) => handleInputFocus('full_name', e)}
                  onBlur={handleInputBlur}
                  className={`w-full px-3 py-2 sm:px-4 sm:py-2.5 bg-pos-bg-primary border-2 rounded-xl text-base sm:text-lg text-pos-text-primary focus:outline-none ${
                    errors.full_name ? 'border-red-500' : 'border-pos-border-secondary focus:border-pos-interactive-primary'
                  }`}
                  required
                />
                {errors.full_name && (
                  <p className="text-red-500 text-sm sm:text-base mt-1.5 font-medium">{errors.full_name}</p>
                )}
              </div>

              <div>
                <label className="block text-base sm:text-lg font-bold text-pos-text-primary mb-1.5 sm:mb-2">
                  Phone
                </label>
                <input
                  ref={inputRefs.phone}
                  type="text"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  onFocus={(e) => handleInputFocus('phone', e)}
                  onBlur={handleInputBlur}
                  className="w-full px-3 py-2 sm:px-4 sm:py-2.5 bg-pos-bg-primary border-2 border-pos-border-secondary rounded-xl text-base sm:text-lg text-pos-text-primary focus:outline-none focus:border-pos-interactive-primary"
                />
              </div>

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
                    Active Field: <span className="text-pos-text-primary font-medium">{activeField.replace('_', ' ')}</span>
                  </div>
                  <div className="w-full min-w-[750px]">
                    <VirtualKeyboard
                      value={formData[activeField] || ''}
                      onChange={handleKeypadChange}
                      onInput={handleKeypadInput}
                      onBackspace={handleKeypadBackspace}
                      onClear={handleKeypadClear}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-3 sm:pt-4">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 sm:px-6 sm:py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors font-bold text-base sm:text-lg"
                >
                  {editingMember ? 'Update' : 'Create'}
                </button>
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="flex-1 px-4 py-2.5 sm:px-6 sm:py-3 bg-pos-bg-primary text-pos-text-primary border-2 border-pos-border-secondary rounded-xl hover:bg-pos-bg-tertiary transition-colors font-bold text-base sm:text-lg"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Members List */}
      {loading ? (
        <div className="bg-pos-bg-secondary rounded-xl overflow-hidden">
          <SkeletonTable rows={10} columns={4} />
        </div>
      ) : (
        <div className="bg-pos-bg-secondary rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px]">
              <thead className="bg-pos-bg-tertiary">
                <tr>
                  <th className="px-3 py-2 sm:px-6 sm:py-3 text-left text-lg sm:text-xl lg:text-2xl font-bold text-pos-text-primary">ID</th>
                  <th className="px-3 py-2 sm:px-6 sm:py-3 text-left text-lg sm:text-xl lg:text-2xl font-bold text-pos-text-primary">Name</th>
                  <th className="px-3 py-2 sm:px-6 sm:py-3 text-left text-lg sm:text-xl lg:text-2xl font-bold text-pos-text-primary">Phone</th>
                  <th className="px-3 py-2 sm:px-6 sm:py-3 text-left text-lg sm:text-xl lg:text-2xl font-bold text-pos-text-primary hidden md:table-cell">Created</th>
                  <th className="px-3 py-2 sm:px-6 sm:py-3 text-left text-base sm:text-lg lg:text-xl font-bold text-pos-text-primary">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pos-border-primary">
                {paginatedMembers.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-12">
                      <div className="flex flex-col items-center justify-center gap-4">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 bg-pos-bg-tertiary rounded-full flex items-center justify-center">
                          <svg className="w-8 h-8 sm:w-10 sm:h-10 text-pos-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a5.25 5.25 0 11-10.5 0 5.25 5.25 0 0110.5 0z" />
                          </svg>
                        </div>
                        <p className="text-pos-text-muted text-lg sm:text-xl font-medium">
                          No members found
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedMembers.map((member) => (
                    <tr key={member.id} className="hover:bg-pos-bg-tertiary">
                      <td className="px-3 py-3 sm:px-6 sm:py-2 text-lg sm:text-xl lg:text-2xl text-pos-text-primary">{member.member_id}</td>
                      <td className="px-3 py-3 sm:px-6 sm:py-2 text-lg sm:text-xl lg:text-2xl font-semibold text-pos-text-primary">{member.full_name}</td>
                      <td className="px-3 py-3 sm:px-6 sm:py-2 text-lg sm:text-xl lg:text-2xl text-pos-text-secondary">{member.phone || '-'}</td>
                      <td className="px-3 py-3 sm:px-6 sm:py-2 text-lg sm:text-xl lg:text-2xl text-pos-text-secondary hidden md:table-cell">
                        {member.created_at ? new Date(member.created_at).toLocaleDateString() : '-'}
                      </td>
                      <td className="px-3 py-3 sm:px-6 sm:py-2 text-left">
                        <div className="flex flex-col sm:flex-row justify-start gap-2 sm:gap-3">
                          <button
                            onClick={() => handleEdit(member)}
                            className="p-1.5 sm:p-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all duration-200 flex items-center justify-center"
                            title="Edit Member"
                          >
                            <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleDeleteClick(member)}
                            className="p-1.5 sm:p-2 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-all duration-200 flex items-center justify-center"
                            title="Delete Member"
                          >
                            <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.683.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Controls */}
      {filteredMembers.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-pos-bg-secondary rounded-xl p-4 sm:p-6">
          <div className="text-lg sm:text-xl lg:text-2xl font-semibold text-pos-text-primary text-center sm:text-left">
            Showing {startIndex + 1} to {Math.min(endIndex, filteredMembers.length)} of {filteredMembers.length} members
          </div>
          
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              onClick={handlePrevious}
              disabled={currentPage === 1}
              className="w-full sm:w-auto px-4 py-2 sm:px-4 sm:py-2 bg-pos-bg-primary border-2 border-pos-border-secondary rounded-xl text-lg sm:text-xl font-bold text-pos-text-primary hover:bg-pos-bg-tertiary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            
            <div className="flex items-center gap-2 flex-wrap justify-center">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                // Show first page, last page, current page, and pages around current
                if (
                  page === 1 ||
                  page === totalPages ||
                  (page >= currentPage - 1 && page <= currentPage + 1)
                ) {
                  return (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`px-3 py-2 sm:px-5 sm:py-3 rounded-xl text-lg sm:text-xl font-bold transition-colors ${
                        currentPage === page
                          ? 'bg-green-600 text-white'
                          : 'bg-pos-bg-primary border-2 border-pos-border-secondary text-pos-text-primary hover:bg-pos-bg-tertiary'
                      }`}
                    >
                      {page}
                    </button>
                  );
                } else if (
                  page === currentPage - 2 ||
                  page === currentPage + 2
                ) {
                  return (
                    <span key={page} className="px-2 sm:px-3 text-pos-text-muted text-lg sm:text-xl">
                      ...
                    </span>
                  );
                }
                return null;
              })}
            </div>
            
            <button
              onClick={handleNext}
              disabled={currentPage === totalPages}
              className="w-full sm:w-auto px-4 py-2 sm:px-4 sm:py-2 bg-pos-bg-primary border-2 border-pos-border-secondary rounded-xl text-lg sm:text-xl font-bold text-pos-text-primary hover:bg-pos-bg-tertiary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}


      {/* Delete Confirmation Modal */}
      {showDeleteModal && memberToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-pos-bg-secondary rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-center w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full">
              <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-center mb-2 text-pos-text-primary">Delete Member</h2>
            <p className="text-pos-text-secondary text-center mb-6">
              Are you sure you want to delete <span className="font-semibold text-pos-text-primary">{memberToDelete.full_name}</span>?
            </p>
            <p className="text-sm text-pos-text-muted text-center mb-6">
              This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleDeleteCancel}
                className="flex-1 bg-pos-bg-primary text-pos-text-primary border-2 border-pos-border-secondary py-3 rounded-lg hover:bg-pos-bg-tertiary transition-colors font-medium text-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="flex-1 bg-red-600 text-white py-3 rounded-lg hover:bg-red-700 transition-colors font-medium text-lg"
              >
                Delete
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
    </div>
  );
};

export default MemberManager;

