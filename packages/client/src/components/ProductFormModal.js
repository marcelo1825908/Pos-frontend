import { useState, useEffect } from 'react';
import KeypadNumpad from './KeypadNumpad';

const ProductFormModal = ({
  isOpen,
  onClose,
  onSubmit,
  product = null,
  categories = [],
  selectedCategoryId = null
}) => {
  const [productForm, setProductForm] = useState({
    name: '',
    button_name: '',
    production_name: '',
    price: '',
    vat_takeout: '',
    vat_eat_in: '',
    barcode: '',
    category_id: selectedCategoryId || '',
    addition_type: '',
    display_index: '',
    in_web_shop: false,
    printer1: '',
    printer2: '',
    printer3: '',
    image: '',
    color: '#3b82f6',
    sub_product_group: false,
    // Weight-based fields
    is_weight_based: false,
    weight_unit: 'kg',
    price_per_unit: '',
    minimum_weight: '',
    maximum_weight: '',
    tare_weight: ''
  });

  const [imageFile, setImageFile] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [activeField, setActiveField] = useState('name');
  const [showKeypad, setShowKeypad] = useState(true);
  const [printers, setPrinters] = useState([]);
  const [selectedPrinters, setSelectedPrinters] = useState([]);

  // Color options for product color picker
  const productColors = [
    '#3b82f6', // Blue
    '#10b981', // Green
    '#ef4444', // Red
    '#ec4899', // Pink
    '#fbbf24', // Yellow
    '#fb923c'  // Orange
  ];

  useEffect(() => {
    // Fetch printers
    const fetchPrinters = async () => {
      try {
        const response = await fetch('https://possystembackend-production.up.railway.app/api/printers');
        const result = await response.json();
        setPrinters(result.data || []);
      } catch (error) {
        console.error('Error fetching printers:', error);
      }
    };
    
    if (isOpen) {
      fetchPrinters();
    }

    if (product) {
      // Edit mode - populate form with product data
      setProductForm({
        name: product.name || '',
        button_name: product.button_name || '',
        production_name: product.production_name || '',
        price: product.price || '',
        vat_takeout: product.vat_takeout || '',
        vat_eat_in: product.vat_eat_in || '',
        barcode: product.barcode || '',
        category_id: product.category_id || selectedCategoryId || '',
        addition_type: product.addition_type || '',
        display_index: product.display_index || '',
        in_web_shop: product.in_web_shop === 1,
        printer1: product.printer1 || '',
        printer2: product.printer2 || '',
        printer3: product.printer3 || '',
        image: product.image || '',
        color: product.color || '#3b82f6',
        // price_vat_inc: product.price_vat_inc || '',
        sub_product_group: product.sub_product_group === 1,
        // Weight-based fields
        is_weight_based: product.is_weight_based === 1,
        weight_unit: product.weight_unit || 'kg',
        price_per_unit: product.price_per_unit || '',
        minimum_weight: product.minimum_weight || '',
        maximum_weight: product.maximum_weight || '',
        tare_weight: product.tare_weight || ''
      });
      
      // Initialize selected printers from product data
      const existingPrinters = [];
      if (product.printer1) existingPrinters.push(product.printer1);
      if (product.printer2) existingPrinters.push(product.printer2);
      if (product.printer3) existingPrinters.push(product.printer3);
      setSelectedPrinters(existingPrinters);
      
      setImageFile(null);
    } else {
      // Add mode - reset form
      setProductForm({
        name: '',
        button_name: '',
        production_name: '',
        price: '',
        vat_takeout: '',
        vat_eat_in: '',
        barcode: '',
        category_id: selectedCategoryId || '',
        addition_type: '',
        display_index: '',
        in_web_shop: false,
        printer1: '',
        printer2: '',
        printer3: '',
        image: '',
        color: '#3b82f6',
        // price_vat_inc: '',
        sub_product_group: false,
        // Weight-based fields
        is_weight_based: false,
        weight_unit: 'kg',
        price_per_unit: '',
        minimum_weight: '',
        maximum_weight: '',
        tare_weight: ''
      });
      setSelectedPrinters([]);
      setImageFile(null);
      setFieldErrors({});
      setHasEditedButtonOrProduction(false);
    }
    setFieldErrors({});
  }, [product, selectedCategoryId, isOpen]);


  const [hasEditedButtonOrProduction, setHasEditedButtonOrProduction] = useState(false);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    const newValue = type === "checkbox" ? checked : value;

    setProductForm((prevForm) => {
      // Only sync fields if adding a new product (not editing)
      // and user hasn't edited button_name or production_name manually
      if (name === "name" && !product && !hasEditedButtonOrProduction) {
        return {
          ...prevForm,
          name: newValue,
          button_name: newValue,
          production_name: newValue,
        };
      }

      // If user edits button_name or production_name manually, stop syncing
      if (name === "button_name" || name === "production_name") {
        setHasEditedButtonOrProduction(true);
      }

      return {
        ...prevForm,
        [name]: newValue,
      };
    });

    // Clear field error when user starts typing
    if (fieldErrors[name]) {
      setFieldErrors({
        ...fieldErrors,
        [name]: "",
      });
    }
  };


  const handleFileChange = (e) => {
    const file = e.target.files[0];
    setImageFile(file);

    if (file) {
      setProductForm({
        ...productForm,
        image: file.name
      });
    } else {
      setProductForm({
        ...productForm,
        image: ''
      });
    }
  };

  const handleAddPrinter = () => {
    if (selectedPrinters.length < 3) {
      setSelectedPrinters([...selectedPrinters, '']);
    }
  };

  const handleRemovePrinter = (index) => {
    const newPrinters = selectedPrinters.filter((_, i) => i !== index);
    setSelectedPrinters(newPrinters);
  };

  const handlePrinterChange = (index, value) => {
    const newPrinters = [...selectedPrinters];
    newPrinters[index] = value;
    setSelectedPrinters(newPrinters);
  };

  const handleSubmit = () => {
    // Validate required fields
   
    const errors = {};
    if (!productForm.name) {
      errors.name = 'Product name is required';
    }
 
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    
    // Update printer fields in form
    const updatedForm = {
      ...productForm,
      printer1: selectedPrinters[0] || '',
      printer2: selectedPrinters[1] || '',
      printer3: selectedPrinters[2] || ''
    };
    onSubmit(updatedForm, imageFile);
  };
 

  const handleKeypadInput = (input) => {
    if (activeField) {
      setProductForm(prev => ({
        ...prev,
        [activeField]: prev[activeField] + input
      }));
    }
  };

  const handleKeypadBackspace = () => {
    if (activeField) {
      setProductForm(prev => ({
        ...prev,
        [activeField]: prev[activeField].toString().slice(0, -1)
      }));
    }
  };

  const handleKeypadClear = () => {
    if (activeField) {
      setProductForm(prev => ({
        ...prev,
        [activeField]: ""
      }));
    }
  };

  const handleKeypadEnter = () => {
    // Keep keypad visible, just blur the active field
    setActiveField(null);
  };

  const handleFieldFocus = (fieldName) => {
    setActiveField(fieldName);
  };



  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-pos-bg-tertiary rounded-lg" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div className="bg-pos-bg-tertiary border-b border-pos-border-secondary px-4 py-2 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-pos-text-primary">
            {product ? 'Edit Product' : 'Add New Product'}
          </h3>
          <button
            onClick={onClose}
            className="text-pos-text-muted hover:text-pos-text-primary transition-colors text-xl leading-none"
          >
            ×
          </button>
        </div>

        {/* Modal Body - Form Section */}
        <div className="px-4 py-2" style={{ maxWidth: "30rem" }}>
          <div className="grid grid-cols-3 gap-3 mb-2">
            <div>
              <label className="block text-xs font-medium text-pos-text-muted mb-1">
                Product Name <span className="text-pos-error">*</span>
              </label>
              <input
                type="text"
                name="name"
                value={productForm.name}
                onChange={handleInputChange}
                onFocus={() => handleFieldFocus('name')}
                className={`w-full bg-pos-bg-primary border ${fieldErrors.name ? 'border-pos-error' : activeField === 'name' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5  text-sm focus:outline-none focus:border-pos-info transition-colors`}
                placeholder="Enter product name"
              />
              {fieldErrors.name && <p className="text-pos-error text-xs mt-0.5">{fieldErrors.name}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-pos-text-muted mb-1">Button Name</label>
              <input
                type="text"
                name="button_name"
                value={productForm.button_name}
                onChange={handleInputChange}
                onFocus={() => handleFieldFocus('button_name')}
                className={`w-full bg-pos-bg-primary border ${activeField === 'button_name' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5  text-sm focus:outline-none focus:border-pos-info transition-colors`}
                placeholder="Display name"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-pos-text-muted mb-1">Production Name</label>
              <input
                type="text"
                name="production_name"
                value={productForm.production_name}
                onChange={handleInputChange}
                onFocus={() => handleFieldFocus('production_name')}
                className={`w-full bg-pos-bg-primary border ${activeField === 'production_name' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5  text-sm focus:outline-none focus:border-pos-info transition-colors`}
                placeholder="Production name"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-pos-text-muted mb-1">Price (VAT Inc)</label>
              <input
                type="number"
                step="0.01"
                name="price"
                value={productForm.price}
                onChange={handleInputChange}
                onFocus={() => handleFieldFocus('price')}
                className={`w-full bg-pos-bg-primary border ${activeField === 'price' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5  text-sm focus:outline-none focus:border-pos-info transition-colors`}
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-pos-text-muted mb-1">Barcode</label>
              <input
                type="text"
                name="barcode"
                value={productForm.barcode}
                onChange={handleInputChange}
                onFocus={() => handleFieldFocus('barcode')}
                className={`w-full bg-pos-bg-primary border ${activeField === 'barcode' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5  text-sm focus:outline-none focus:border-pos-info transition-colors`}
                placeholder="Barcode"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-pos-text-muted mb-1">VAT Takeout (%)</label>
              <input
                type="number"
                step="0.01"
                name="vat_takeout"
                value={productForm.vat_takeout}
                onChange={handleInputChange}
                onFocus={() => handleFieldFocus('vat_takeout')}
                className={`w-full bg-pos-bg-primary border ${activeField === 'vat_takeout' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5  text-sm focus:outline-none focus:border-pos-info transition-colors`}
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-pos-text-muted mb-1">VAT Eat-in (%)</label>
              <input
                type="number"
                step="0.01"
                name="vat_eat_in"
                value={productForm.vat_eat_in}
                onChange={handleInputChange}
                onFocus={() => handleFieldFocus('vat_eat_in')}
                className={`w-full bg-pos-bg-primary border ${activeField === 'vat_eat_in' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5  text-sm focus:outline-none focus:border-pos-info transition-colors`}
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-pos-text-muted mb-1">Category</label>
              <div className="relative">
                <select
                  name="category_id"
                  value={productForm.category_id}
                  onChange={handleInputChange}
                  className="w-full bg-pos-bg-primary border-2 border-pos-border-secondary text-pos-text-primary px-3 py-2 rounded-xl text-sm font-medium appearance-none cursor-pointer focus:outline-none focus:border-pos-info focus:ring-2 focus:ring-blue-200 transition-all duration-200 hover:border-gray-400"
                >
                  <option value="">Select Category</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                  <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-pos-text-muted mb-1">Product Image</label>
              <input
                type="file"
                name="image"
                accept="image/*"
                onChange={handleFileChange}
                className="w-full bg-pos-bg-primary border border-pos-border-secondary text-pos-text-primary px-2 py-1  text-xs focus:outline-none focus:border-pos-info transition-colors file:mr-2 file:py-0.5 file:px-2 file: file:border-0 file:text-xs file:bg-pos-interactive-primary file:text-pos-text-primary hover:file:bg-pos-interactive-hover file:cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-pos-text-muted mb-1">Addition Type</label>
              <input
                type="text"
                name="addition_type"
                value={productForm.addition_type}
                onChange={handleInputChange}
                onFocus={() => handleFieldFocus('addition_type')}
                className={`w-full bg-pos-bg-primary border ${activeField === 'addition_type' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5  text-sm focus:outline-none focus:border-pos-info transition-colors`}
                placeholder="Addition type"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-pos-text-muted mb-1">Product Color</label>
              <div className="flex gap-1 mt-2">
                {productColors.map(color => (
                  <div
                    key={color}
                    className={`w-6 h-6  cursor-pointer border-2 flex items-center justify-center ${productForm.color === color ? 'border-white' : 'border-transparent'}`}
                    style={{ backgroundColor: color }}
                    onClick={() => setProductForm({ ...productForm, color })}
                  >
                    {productForm.color === color && <span className="text-white text-xs">✓</span>}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center">
              <label className="flex items-center cursor-pointer mt-4">
                <input
                  type="checkbox"
                  name="sub_product_group"
                  checked={productForm.sub_product_group}
                  onChange={handleInputChange}
                  className="w-3 h-3 text-pos-info bg-pos-bg-primary border-pos-border-secondary  focus:ring-pos-info focus:ring-1"
                />
                <span className="ml-2 text-xs text-pos-text-primary">Sub-Product Group</span>
              </label>
            </div>

            {/* Weight-Based Product Section */}
            <div className="col-span-3 border-t border-pos-border-secondary pt-3 mt-2">
              <div className="flex items-center mb-3">
                <label className="flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_weight_based"
                    checked={productForm.is_weight_based}
                    onChange={handleInputChange}
                    className="w-4 h-4 text-pos-info bg-pos-bg-primary border-pos-border-secondary focus:ring-pos-info focus:ring-1"
                  />
                  <span className="ml-2 text-sm font-medium text-pos-text-primary">⚖️ Weight-Based Product (Scale Required)</span>
                </label>
              </div>

              {productForm.is_weight_based && (
                <div className="grid grid-cols-3 gap-3 pl-6 border-l-2 border-orange-500">
                  <div>
                    <label className="block text-xs font-medium text-pos-text-muted mb-1">
                      Weight Unit <span className="text-pos-error">*</span>
                    </label>
                    <select
                      name="weight_unit"
                      value={productForm.weight_unit}
                      onChange={handleInputChange}
                      className="w-full bg-pos-bg-primary border border-pos-border-secondary text-pos-text-primary px-2 py-1.5 text-sm focus:outline-none focus:border-pos-info transition-colors"
                    >
                      <option value="kg">Kilogram (kg)</option>
                      <option value="g">Gram (g)</option>
                      <option value="lb">Pound (lb)</option>
                      <option value="oz">Ounce (oz)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-pos-text-muted mb-1">
                      Price per {productForm.weight_unit} <span className="text-pos-error">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      name="price_per_unit"
                      value={productForm.price_per_unit}
                      onChange={handleInputChange}
                      onFocus={() => handleFieldFocus('price_per_unit')}
                      className={`w-full bg-pos-bg-primary border ${activeField === 'price_per_unit' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5 text-sm focus:outline-none focus:border-pos-info transition-colors`}
                      placeholder="e.g., 12.99"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-pos-text-muted mb-1">
                      Minimum Weight
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      name="minimum_weight"
                      value={productForm.minimum_weight}
                      onChange={handleInputChange}
                      onFocus={() => handleFieldFocus('minimum_weight')}
                      className={`w-full bg-pos-bg-primary border ${activeField === 'minimum_weight' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5 text-sm focus:outline-none focus:border-pos-info transition-colors`}
                      placeholder="e.g., 0.5"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-pos-text-muted mb-1">
                      Maximum Weight
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      name="maximum_weight"
                      value={productForm.maximum_weight}
                      onChange={handleInputChange}
                      onFocus={() => handleFieldFocus('maximum_weight')}
                      className={`w-full bg-pos-bg-primary border ${activeField === 'maximum_weight' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5 text-sm focus:outline-none focus:border-pos-info transition-colors`}
                      placeholder="e.g., 5.0"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-pos-text-muted mb-1">
                      Tare Weight (Container)
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      name="tare_weight"
                      value={productForm.tare_weight}
                      onChange={handleInputChange}
                      onFocus={() => handleFieldFocus('tare_weight')}
                      className={`w-full bg-pos-bg-primary border ${activeField === 'tare_weight' ? 'border-pos-info' : 'border-pos-border-secondary'} text-pos-text-primary px-2 py-1.5 text-sm focus:outline-none focus:border-pos-info transition-colors`}
                      placeholder="e.g., 0.1"
                    />
                  </div>

                  <div className="col-span-3">
                    <div className="bg-orange-50 border border-orange-200 rounded p-2 text-xs text-gray-700">
                      <strong>ℹ️ Note:</strong> Weight-based products require a Bizerba scale. Price will be calculated as: Weight × Price per {productForm.weight_unit}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Printer Selection - Integrated in Grid */}
            <div className="col-span-3">
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-medium text-pos-text-muted">
                  Printers (Max 3) {selectedPrinters.length < 3 && (
                    <button
                      type="button"
                      onClick={handleAddPrinter}
                      className="ml-2 text-pos-info hover:text-pos-info-hover text-xs"
                    >
                      + Add Printer
                    </button>
                  )}
                </label>
              </div>
              {selectedPrinters.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {selectedPrinters.map((printer, index) => (
                    <div key={index} className="flex gap-1 items-center">
                      <select
                        value={printer}
                        onChange={(e) => handlePrinterChange(index, e.target.value)}
                        className="flex-1 bg-pos-bg-primary border border-pos-border-secondary text-pos-text-primary px-2 py-1 text-xs focus:outline-none focus:border-pos-info transition-colors"
                      >
                        <option value="">Select Printer</option>
                        {printers.map(p => (
                          <option key={p.id} value={p.name}>{p.name}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRemovePrinter(index)}
                        className="px-1.5 py-1 bg-pos-error text-white text-xs hover:bg-opacity-80 transition-colors"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-pos-text-muted">No printers assigned</div>
              )}
            </div>
          </div>
        </div>

        {/* Keypad Section */}
        {showKeypad && (
          <div className="px-4 py-2 flex-1 flex flex-col items-center justify-center" >
            <div className="mb-1 text-sm text-pos-text-muted text-center">
              Active Field: <span className="text-pos-text-primary font-medium">{activeField || 'None'}</span>
            </div>
            <div className="flex-1 flex items-center justify-center w-full max-w-2xl">
              <KeypadNumpad
                onInput={handleKeypadInput}
                onEnter={handleKeypadEnter}
                onBackspace={handleKeypadBackspace}
                onClear={handleKeypadClear}
                defaultMode="keypad"
                showDecimal={['price', 'vat_takeout', 'vat_eat_in', 'price_per_unit', 'minimum_weight', 'maximum_weight', 'tare_weight'].includes(activeField)}
                className="w-full"
              />
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="bg-pos-bg-tertiary border-t border-pos-border-secondary px-4 py-2 flex items-center justify-between gap-3 flex-shrink-0">
          {/* Keypad Toggle Button */}
          <button
            type="button"
            onClick={() => setShowKeypad(!showKeypad)}
            className={`px-3 py-1.5  text-sm font-medium transition-colors ${showKeypad
              ? 'bg-pos-info text-white'
              : 'bg-pos-bg-primary border border-pos-border-secondary text-pos-text-primary hover:bg-pos-interactive-primary'
              }`}>
            {showKeypad ? 'Hide Keyboard' : 'Show Keyboard'} ⌨️
          </button>
          <div className='flex gap-2'>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-pos-bg-primary text-pos-text-primary border border-pos-border-secondary  text-sm font-medium hover:bg-pos-interactive-primary transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              className="px-6 py-2 bg-pos-bg-primary text-pos-text-primary border border-pos-border-secondary  text-sm font-medium hover:bg-pos-interactive-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {product ? 'Update' : 'Add'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductFormModal;
