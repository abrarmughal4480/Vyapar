'use client'

import React, { useState, useEffect, useCallback, useRef, useLayoutEffect } from 'react'
import AppIcon from '../../../components/AppIcon';
import { useRouter } from 'next/navigation'
import Toast from '../../../components/Toast'
import { CustomDropdown, type DropdownOption } from '../../../components/CustomDropdown'
import { PaymentMethodDropdown } from '../../../components/PaymentMethodDropdown'
import { useBankAccounts } from '../../../hooks/useBankAccounts'
import ReactDOM from 'react-dom'
import { getToken } from '../../../lib/auth'
import { createDeliveryChallan } from '../../../../http/deliveryChallan'
import { getCustomerParties, getPartyBalance } from '../../../../http/parties'
import { getUserItems } from '../../../../http/items'
import { useSidebar } from '../../../contexts/SidebarContext'

const getUnitDisplay = (unit: any) => {
  if (!unit) return 'NONE';
  
  if (typeof unit === 'object' && unit.base) {
    const base = unit.base || 'NONE';
    const secondary = unit.secondary && unit.secondary !== 'None' ? unit.secondary : null;
    
    return base;
  }
  
  if (typeof unit === 'string' && unit.includes(' / ')) {
    const parts = unit.split(' / ');
    return parts[0] || 'NONE';
  }
  
  if (typeof unit === 'string') {
    return unit || 'NONE';
  }
  
  return 'NONE';
};

const convertQuantity = (currentQty: string, fromUnit: string, toUnit: string, itemData: any): string => {
  if (!currentQty || !fromUnit || !toUnit || fromUnit === toUnit) {
    return currentQty;
  }

  const qty = parseFloat(currentQty);
  if (isNaN(qty)) return currentQty;

  const unit = itemData.unit;
  if (!unit) return currentQty;

  // Handle object format with conversion factor
  if (typeof unit === 'object' && unit.conversionFactor) {
    const factor = unit.conversionFactor;
    let convertedQty = qty;
    
    // If converting from base to secondary, multiply by factor
    if (fromUnit === unit.base && toUnit === unit.secondary) {
      convertedQty = qty * factor;
    }
    // If converting from secondary to base, divide by factor
    else if (fromUnit === unit.secondary && toUnit === unit.base) {
      convertedQty = qty / factor;
    }
    
    // Round to nearest whole number for quantity
    return Math.round(convertedQty).toString();
  }
  
  // Handle string format like "Piece / Packet"
  if (typeof unit === 'string' && unit.includes(' / ')) {
    const parts = unit.split(' / ');
    if (parts.length === 2) {
      // Simple conversion: if going from first to second unit, multiply by 10
      // This is a fallback conversion factor
      if (fromUnit === parts[0] && toUnit === parts[1]) {
        return Math.round(qty * 10).toString();
      }
      if (fromUnit === parts[1] && toUnit === parts[0]) {
        return Math.round(qty / 10).toString();
      }
    }
  }
  
  return currentQty;
};

const convertPrice = (currentPrice: string, fromUnit: string, toUnit: string, itemData: any): string => {
  if (!currentPrice || !fromUnit || !toUnit || fromUnit === toUnit) {
    return currentPrice;
  }

  const price = parseFloat(currentPrice);
  if (isNaN(price)) return currentPrice;

  const unit = itemData.unit;
  if (!unit) return currentPrice;

  if (typeof unit === 'object' && unit.conversionFactor) {
    const factor = unit.conversionFactor;
    let convertedPrice = price;
    
    if (fromUnit === unit.base && toUnit === unit.secondary) {
      convertedPrice = price * factor;
    }
    else if (fromUnit === unit.secondary && toUnit === unit.base) {
      convertedPrice = price / factor;
    }
    
    return (Math.round(convertedPrice * 100) / 100).toFixed(2);
  }
  
  if (typeof unit === 'string' && unit.includes(' / ')) {
    const parts = unit.split(' / ');
    if (parts.length === 2) {
      if (fromUnit === parts[0] && toUnit === parts[1]) {
        return (Math.round(price * 10 * 100) / 100).toFixed(2);
      }
      if (fromUnit === parts[1] && toUnit === parts[0]) {
        return (Math.round(price / 10 * 100) / 100).toFixed(2);
      }
    }
  }
  
  return currentPrice;
};

const calculatePriceForQuantity = (qty: number, itemData: any) => {
  if (!itemData) return 0;
  
  const quantity = parseFloat(qty.toString()) || 0;
  const minWholesaleQty = itemData.minimumWholesaleQuantity || 0;
  const wholesalePrice = itemData.wholesalePrice || 0;
  const salePrice = itemData.salePrice || 0;
  
  if (quantity >= minWholesaleQty && wholesalePrice > 0) {
    return wholesalePrice;
  }
  
  return salePrice;
};

interface FormData {
  refNo: string;
  invoiceDate: string;
  dueDate: string;
  customer: string;
  phone: string;
  items: { id: number; item: string; qty: string; unit: string; customUnit: string; price: string; amount: number }[];
  description: string;
  image: File | null;
  discount: number;
  discountType: string;
  tax: string;
  taxType: string;
  taxAmount: number;
}



function ItemRow({
  item,
  index,
  handleItemChange,
  showItemSuggestions,
  setShowItemSuggestions,
  itemSuggestions,
  deleteRow,
  formData,
  fetchItemSuggestions,
  addRow
}: {
  item: { id: number; item: string; qty: string; unit: string; customUnit: string; price: string; amount: number };
  index: number;
  handleItemChange: (index: number, field: string, value: any) => void;
  showItemSuggestions: {[id: number]: boolean};
  setShowItemSuggestions: React.Dispatch<React.SetStateAction<{[id: number]: boolean}>>;
  itemSuggestions: any[];
  deleteRow: (index: number) => void;
  formData: FormData;
  fetchItemSuggestions: () => void;
  addRow: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const [unitDropdownIndex, setUnitDropdownIndex] = useState(0);
  const [itemDropdownIndex, setItemDropdownIndex] = useState(0);

  const updateDropdownPosition = () => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      const style: React.CSSProperties = {
        position: 'absolute' as const,
        top: rect.bottom + window.scrollY + 4,
        left: rect.left + window.scrollX + 4,
        width: rect.width,
        zIndex: 9999
      };
      console.log('Dropdown position:', style);
      setDropdownStyle(style);
    }
  };

  useLayoutEffect(() => {
    if (showItemSuggestions[item.id]) {
      updateDropdownPosition();
      window.addEventListener('scroll', updateDropdownPosition, true);
      window.addEventListener('resize', updateDropdownPosition);
      // Add click outside logic
      const handleClickOutside = (event: MouseEvent) => {
        if (
          inputRef.current &&
          !inputRef.current.contains(event.target as Node)
        ) {
          setShowItemSuggestions((prev: any) => ({ ...prev, [item.id]: false }));
        }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        window.removeEventListener('scroll', updateDropdownPosition, true);
        window.removeEventListener('resize', updateDropdownPosition);
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [showItemSuggestions[item.id]]);

  const handleFocus = () => {
    console.log('Item input focused, fetching suggestions...');
    console.log('Item ID:', item.id);
    fetchItemSuggestions();
    setShowItemSuggestions((prev: any) => {
      const newState = { ...prev, [item.id]: true };
      console.log('Updated showItemSuggestions:', newState);
      return newState;
    });
    updateDropdownPosition();
  };

  return (
    <tr
      className={`border-b border-gray-100 ${index % 2 === 0 ? 'bg-white' : 'bg-blue-50'} hover:bg-blue-100 transition-colors`}
    >
      <td className="py-2 px-2 font-medium">{index + 1}</td>
      <td className="py-2 px-2">
        <input
          ref={inputRef}
          type="text"
          value={item.item}
          onChange={e => {
            console.log('Item input changed:', e.target.value);
            handleItemChange(index, 'item', e.target.value);
            setItemDropdownIndex(0); // Reset index when typing
          }}
          onFocus={handleFocus}
          onBlur={() => {
            console.log('Item input blurred');
            setTimeout(() => setShowItemSuggestions((prev: any) => ({ ...prev, [item.id]: false })), 200);
          }}
          onKeyDown={(e) => {
            if (!showItemSuggestions[item.id] || itemSuggestions.length === 0) return;
            
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setItemDropdownIndex(prev => 
                prev < itemSuggestions.length - 1 ? prev + 1 : 0
              );
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setItemDropdownIndex(prev => 
                prev > 0 ? prev - 1 : itemSuggestions.length - 1
              );
            } else if (e.key === 'Enter') {
              e.preventDefault();
              const filteredItems = itemSuggestions.filter((i: any) => i.name && i.name.toLowerCase().includes(item.item.toLowerCase()));
              if (filteredItems[itemDropdownIndex]) {
                const selectedItem = filteredItems[itemDropdownIndex];
                const unitDisplay = getUnitDisplay(selectedItem.unit);
                handleItemChange(index, 'item', selectedItem.name);
                handleItemChange(index, 'unit', unitDisplay);
                
                let initialPrice = selectedItem.salePrice || 0;
                if (selectedItem.unit && typeof selectedItem.unit === 'object' && selectedItem.unit.conversionFactor) {
                  if (unitDisplay === selectedItem.unit.base) {
                    initialPrice = selectedItem.salePrice || 0;
                  } else if (unitDisplay === selectedItem.unit.secondary) {
                    initialPrice = (selectedItem.salePrice || 0) * selectedItem.unit.conversionFactor;
                  }
                }
                
                // Don't apply wholesale price immediately - only when quantity meets minimum requirement
                // The wholesale price will be applied when quantity changes via calculatePriceForQuantity function
                
                handleItemChange(index, 'price', initialPrice.toString());
                handleItemChange(index, 'qty', '1');
                const amount = initialPrice * 1;
                handleItemChange(index, 'amount', amount);
                setShowItemSuggestions((prev: any) => ({ ...prev, [item.id]: false }));
              }
            } else if (e.key === 'Escape') {
              setShowItemSuggestions((prev: any) => ({ ...prev, [item.id]: false }));
            }
          }}
          className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all"
          placeholder="Enter item name..."
          data-testid={`item-input-${item.id}`}
        />
        {showItemSuggestions[item.id] && typeof window !== 'undefined' && (() => {
          console.log('Rendering item suggestions dropdown for item', item.id);
          console.log('showItemSuggestions:', showItemSuggestions);
          console.log('itemSuggestions length:', itemSuggestions.length);
          console.log('itemSuggestions:', itemSuggestions);
          console.log('Dropdown style:', dropdownStyle);
          return ReactDOM.createPortal(
          <ul style={dropdownStyle} className="bg-white border border-blue-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {itemSuggestions.length > 0 ? (
              (() => {
                const filteredItems = itemSuggestions.filter((i: any) => i.name && i.name.toLowerCase().includes(item.item.toLowerCase()));
                console.log('Filtered items for search term:', item.item, 'Result:', filteredItems);
                return filteredItems.map((i: any, idx: number) => (
                  <li
                    key={i._id}
                    className={`px-4 py-2 cursor-pointer transition-colors border-b border-gray-100 last:border-b-0 ${
                      idx === itemDropdownIndex 
                        ? 'bg-blue-500 text-white' 
                        : 'hover:bg-blue-100'
                    }`}
                    onMouseDown={() => {
                      const unitDisplay = getUnitDisplay(i.unit);
                      handleItemChange(index, 'item', i.name);
                      handleItemChange(index, 'unit', unitDisplay);
                      
                      let initialPrice = i.salePrice || 0;
                      if (i.unit && typeof i.unit === 'object' && i.unit.conversionFactor) {
                        if (unitDisplay === i.unit.base) {
                          initialPrice = i.salePrice || 0;
                        } else if (unitDisplay === i.unit.secondary) {
                          initialPrice = (i.salePrice || 0) * i.unit.conversionFactor;
                        }
                      }
                      
                      // Don't apply wholesale price immediately - only when quantity meets minimum requirement
                      // The wholesale price will be applied when quantity changes via calculatePriceForQuantity function
                      
                      handleItemChange(index, 'price', initialPrice.toString());
                      handleItemChange(index, 'qty', '1');
                      const amount = initialPrice * 1;
                      handleItemChange(index, 'amount', amount);
                      setShowItemSuggestions((prev: any) => ({ ...prev, [item.id]: false }));
                    }}
                  >
                                        <div className="flex justify-between items-center">
                      <span className={`font-medium ${idx === itemDropdownIndex ? 'text-white' : 'text-gray-800'}`}>{i.name}</span>
                      <span className={`text-xs ${idx === itemDropdownIndex ? 'text-blue-100' : 'text-gray-500'}`}>{getUnitDisplay(i.unit) || 'NONE'} • PKR {(() => {
                        let displayPrice = i.salePrice || 0;
                        if (i.unit && typeof i.unit === 'object' && i.unit.conversionFactor) {
                          const unitDisplay = getUnitDisplay(i.unit);
                          if (unitDisplay === i.unit.base) {
                            displayPrice = i.salePrice || 0;
                          } else if (unitDisplay === i.unit.secondary) {
                            displayPrice = (i.salePrice || 0) * i.unit.conversionFactor;
                          }
                        }
                        return displayPrice;
                      })()} • Qty: {i.stock ?? 0}</span>
                    </div>
                    </li>
                  ));
                })()
            ) : (
              <li className="px-4 py-3 text-center">
                <div className="text-gray-500 text-sm">
                  {itemSuggestions.length === 0 ? (
                    <div>
                      <div className="text-gray-400 mb-1"><AppIcon name="📦" className="w-5 h-5 inline-block align-[-4px]" /></div>
                      <div>No items available</div>
                      <div className="text-xs text-gray-400 mt-1">Add items in the Items section first</div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-gray-400 mb-1"><AppIcon name="🔍" className="w-5 h-5 inline-block align-[-4px]" /></div>
                      <div>No matching items</div>
                      <div className="text-xs text-gray-400 mt-1">Try a different search term</div>
                    </div>
                  )}
                </div>
              </li>
            )}
          </ul>,
          document.body
        );
        })()}
      </td>
      <td className="py-2 px-2">
        <input
          type="number"
          value={item.qty}
          min={0}
          onChange={e => {
            handleItemChange(index, 'qty', e.target.value);
            // If this is the last row and qty is not empty, add a new row
            if (
              index === formData.items.length - 1 &&
              e.target.value
            ) {
              // Add a new row
              addRow();
            }
          }}
          className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all"
        />
      </td>
      <td className="py-2 px-2">
        <CustomDropdown
          options={(() => {
            const options: DropdownOption[] = [];
            
            // Add base and secondary units if they exist in the item data
            if (item.item) {
              const selectedItem = itemSuggestions.find(i => i.name === item.item);
              if (selectedItem && selectedItem.unit) {
                const unit = selectedItem.unit;
                
                // Handle object format with conversion factor
                if (typeof unit === 'object' && unit.base) {
                  // Add base unit
                  if (unit.base && unit.base !== 'NONE') {
                    options.push({ value: unit.base, label: unit.base });
                  }
                  // Add secondary unit if it exists and is different from base
                  if (unit.secondary && unit.secondary !== 'None' && unit.secondary !== unit.base) {
                    options.push({ value: unit.secondary, label: unit.secondary });
                  }
                }
                // Handle string format like "Piece / Packet"
                else if (typeof unit === 'string' && unit.includes(' / ')) {
                  const parts = unit.split(' / ');
                  // Add both parts as separate options
                  if (parts[0] && parts[0] !== 'NONE') {
                    options.push({ value: parts[0], label: parts[0] });
                  }
                  if (parts[1] && parts[1] !== 'None') {
                    options.push({ value: parts[1], label: parts[1] });
                  }
                }
                // Handle simple string unit
                else if (typeof unit === 'string') {
                  options.push({ value: unit, label: unit });
                }
              }
            }
            
            // If no units found from item, add NONE
            if (options.length === 0) {
              options.push({ value: 'NONE', label: 'NONE' });
            }
            return options;
          })()}
          value={item.unit}
          onChange={val => {
            const selectedItem = itemSuggestions.find(i => i.name === item.item);
            if (selectedItem) {
              // Don't convert quantity - keep it the same
              // Only update price based on the new unit and current quantity
              if (item.qty) {
                // Convert current quantity to base unit for wholesale check
                let convertedQty = parseFloat(item.qty) || 0;
                if (selectedItem.unit && typeof selectedItem.unit === 'object' && selectedItem.unit.conversionFactor) {
                  if (val === selectedItem.unit.secondary) {
                    convertedQty = convertedQty * selectedItem.unit.conversionFactor;
                  }
                }
                
                const minWholesaleQty = selectedItem.minimumWholesaleQuantity || 0;
                const wholesalePrice = selectedItem.wholesalePrice || 0;
                
                let finalPrice;
                if (convertedQty >= minWholesaleQty && wholesalePrice > 0) {
                  // Apply wholesale pricing
                  if (val === selectedItem.unit?.base) {
                    finalPrice = wholesalePrice;
                  } else if (val === selectedItem.unit?.secondary && selectedItem.unit?.conversionFactor) {
                    finalPrice = wholesalePrice * selectedItem.unit.conversionFactor;
                  } else {
                    finalPrice = wholesalePrice;
                  }
                } else {
                  // Apply regular sale pricing
                  if (val === selectedItem.unit?.base) {
                    finalPrice = selectedItem.salePrice || 0;
                  } else if (val === selectedItem.unit?.secondary && selectedItem.unit?.conversionFactor) {
                    finalPrice = (selectedItem.salePrice || 0) * selectedItem.unit.conversionFactor;
                  } else {
                    finalPrice = selectedItem.salePrice || 0;
                  }
                }
                
                handleItemChange(index, 'price', finalPrice.toString());
              } else {
                // If no quantity, just set the sale price converted to appropriate unit
                if (val === selectedItem.unit?.base) {
                  handleItemChange(index, 'price', (selectedItem.salePrice || 0).toString());
                } else if (val === selectedItem.unit?.secondary && selectedItem.unit?.conversionFactor) {
                  handleItemChange(index, 'price', ((selectedItem.salePrice || 0) * selectedItem.unit.conversionFactor).toString());
                } else {
                  handleItemChange(index, 'price', (selectedItem.salePrice || 0).toString());
                }
              }
            }
            handleItemChange(index, 'unit', val);
          }}
          dropdownIndex={unitDropdownIndex}
          setDropdownIndex={setUnitDropdownIndex}
          optionsCount={(() => {
            const options: DropdownOption[] = [];
            if (item.item) {
              const selectedItem = itemSuggestions.find(i => i.name === item.item);
              if (selectedItem && selectedItem.unit) {
                const unit = selectedItem.unit;
                if (typeof unit === 'object' && unit.base) {
                  if (unit.base && unit.base !== 'NONE') options.push({ value: unit.base, label: unit.base });
                  if (unit.secondary && unit.secondary !== 'None' && unit.secondary !== unit.base) options.push({ value: unit.secondary, label: unit.secondary });
                } else if (typeof unit === 'string' && unit.includes(' / ')) {
                  const parts = unit.split(' / ');
                  if (parts[0] && parts[0] !== 'NONE') options.push({ value: parts[0], label: parts[0] });
                  if (parts[1] && parts[1] !== 'None') options.push({ value: parts[1], label: parts[1] });
                } else if (typeof unit === 'string') {
                  options.push({ value: unit, label: unit });
                }
              }
            }
            if (options.length === 0) options.push({ value: 'NONE', label: 'NONE' });
            return options.length;
          })()}
        />
        {item.unit === 'Custom' && (
          <input
            type="text"
            value={item.customUnit}
            onChange={e => handleItemChange(index, 'customUnit', e.target.value)}
            className="mt-2 w-full px-3 py-2 border-2 border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200"
            placeholder="Enter custom unit"
          />
        )}
      </td>
      <td className="py-2 px-2">
        <div className="relative">
          <input
            type="number"
            value={item.price}
            min={0}
            onChange={e => handleItemChange(index, 'price', e.target.value)}
            className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all"
          />
          {/* Wholesale price indicator */}
          {(() => {
            const selectedItem = itemSuggestions.find(i => i.name === item.item);
            if (selectedItem && item.qty) {
              const qty = parseFloat(item.qty) || 0;
              const minWholesaleQty = selectedItem.minimumWholesaleQuantity || 0;
              const wholesalePrice = selectedItem.wholesalePrice || 0;
              const currentPrice = parseFloat(item.price) || 0;
              
              // Convert quantity to base unit for comparison
              let convertedQty = qty;
              if (selectedItem.unit && typeof selectedItem.unit === 'object' && selectedItem.unit.conversionFactor) {
                if (item.unit === selectedItem.unit.secondary) {
                  convertedQty = qty * selectedItem.unit.conversionFactor;
                }
              }
              
              // Calculate expected wholesale price for current unit
              let expectedWholesalePrice = wholesalePrice;
              if (selectedItem.unit && typeof selectedItem.unit === 'object' && selectedItem.unit.conversionFactor) {
                if (item.unit === selectedItem.unit.secondary) {
                  expectedWholesalePrice = wholesalePrice * selectedItem.unit.conversionFactor;
                }
              }
              
              if (convertedQty >= minWholesaleQty && wholesalePrice > 0 && Math.abs(currentPrice - expectedWholesalePrice) < 0.01) {
                return (
                  <div className="absolute -top-2 -right-2 bg-green-500 text-white text-xs px-2 py-1 rounded-full shadow-sm">
                    Wholesale
                  </div>
                );
              }
            }
            return null;
          })()}
        </div>
      </td>
      <td className="py-2 px-2">
        <span className="text-gray-900 font-semibold">{isNaN(item.amount) ? '0.00' : item.amount.toFixed(2)} {item.unit === 'Custom' && item.customUnit ? item.customUnit : item.unit !== 'NONE' ? item.unit : ''}</span>
      </td>
      <td className="py-2 px-2 flex gap-1">
        {formData.items.length > 1 && (
          <button
            type="button"
            className="text-red-600 hover:text-red-700 px-2 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 transition-colors"
            onClick={() => deleteRow(index)}
            title="Delete row"
          >
            –
          </button>
        )}
      </td>
    </tr>
  );
}

export default function CreateSalesOrderPage() {
  const router = useRouter()
  
  // Bank accounts hook
  const { bankAccounts, refetch: refetchBankAccounts } = useBankAccounts();
  
  const [formData, setFormData] = useState<FormData>({
    refNo: '1',
    invoiceDate: new Date().toISOString().split('T')[0],
    dueDate: new Date().toISOString().split('T')[0],
    customer: '',
    phone: '',
    items: [
      { id: 1, item: '', qty: '', unit: 'NONE', customUnit: '', price: '', amount: 0 },
      { id: 2, item: '', qty: '', unit: 'NONE', customUnit: '', price: '', amount: 0 }
    ],
    description: '',
    image: null,
    discount: 0,
    discountType: '%',
    tax: '',
    taxType: '%',
    taxAmount: 0
  })
  
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false)
  const [customerSuggestions, setCustomerSuggestions] = useState<any[]>([])
  const [itemSuggestions, setItemSuggestions] = useState<any[]>([])
  const [showItemSuggestions, setShowItemSuggestions] = useState<{[id: number]: boolean}>({})
  const [partyBalance, setPartyBalance] = useState<number|null>(null)
  
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [showDescription, setShowDescription] = useState(false)
  const [showImage, setShowImage] = useState(false)
  const [toast, setToast] = useState<{ message: string; type?: 'success' | 'error' } | null>(null)
  const [uploadedImage, setUploadedImage] = useState<string | null>(null)
  const [imageUploading, setImageUploading] = useState(false)
  
  // Import sidebar context for auto-collapse
  const { setIsCollapsed } = useSidebar();
  const [wasSidebarCollapsed, setWasSidebarCollapsed] = useState(false);
  
  // Dropdown index states for keyboard navigation
  const [discountDropdownIndex, setDiscountDropdownIndex] = useState(0);
  const [taxDropdownIndex, setTaxDropdownIndex] = useState(0);
  const [paymentTypeDropdownIndex, setPaymentTypeDropdownIndex] = useState(0);
  const [customerDropdownIndex, setCustomerDropdownIndex] = useState(0);

  // Auto-collapse sidebar when page opens and restore when closing
  useEffect(() => {
    // Store current sidebar state and collapse it
    const currentSidebarState = document.body.classList.contains('sidebar-collapsed') || 
                               document.documentElement.classList.contains('sidebar-collapsed');
    setWasSidebarCollapsed(currentSidebarState);
    
    // Collapse sidebar for better form experience
    setIsCollapsed(true);
    
    // Restore sidebar state when component unmounts
    return () => {
      setIsCollapsed(wasSidebarCollapsed);
    };
  }, [setIsCollapsed, wasSidebarCollapsed]);

  // Click outside to close dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element
      
      // Close customer dropdown if clicking outside
      if (searchDropdownOpen && !target.closest('.customer-search-container')) {
        setSearchDropdownOpen(false)
      }
      
      // Close item suggestions if clicking outside
      const hasOpenItemSuggestions = Object.values(showItemSuggestions).some(Boolean)
      if (hasOpenItemSuggestions) {
        const clickedOnItemInput = target.closest('input[data-testid^="item-input-"]')
        if (!clickedOnItemInput) {
          setShowItemSuggestions({})
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [searchDropdownOpen, showItemSuggestions])

  // Unit options
  const unitOptions = ['NONE', 'PCS', 'KG', 'METER', 'LITER', 'BOX', 'DOZEN']
  const taxOptions = ['NONE', 'GST 5%', 'GST 12%', 'GST 18%', 'GST 28%']




  // Calculate amount for each item
  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.map(item => ({
        ...item,
        amount: (parseFloat(item.qty) || 0) * (parseFloat(item.price) || 0)
      }))
    }))
  }, [])

  // Calculate totals
  const subtotal = formData.items.reduce((sum, item) => sum + (item.amount || 0), 0)
  const discountAmount = formData.discountType === '%' 
    ? (subtotal * formData.discount) / 100 
    : formData.discount
  const totalAfterDiscount = subtotal - discountAmount
  const taxAmount = formData.tax && !isNaN(Number(formData.tax)) 
    ? (formData.taxType === '%' 
      ? (totalAfterDiscount * Number(formData.tax) / 100)
      : Number(formData.tax))
    : 0
  const grandTotal = totalAfterDiscount + taxAmount

  // Update item in the form
  const updateItem = (index: number, field: string, value: any) => {
    console.log(`updateItem called: index=${index}, field=${field}, value=${value}`);
    setFormData(prev => {
      const updated = {
        ...prev,
        items: prev.items.map((item, i) => {
          if (i === index) {
            const updatedItem = { ...item, [field]: value }
            
            // If quantity is changing, recalculate price based on wholesale logic
            if (field === 'qty') {
              const selectedItem = itemSuggestions.find(i => i.name === item.item);
              if (selectedItem) {
                // First check if wholesale pricing should be applied
                const minWholesaleQty = selectedItem.minimumWholesaleQuantity || 0;
                const wholesalePrice = selectedItem.wholesalePrice || 0;
                
                // Convert quantity to base unit for comparison
                let convertedQty = value;
                if (selectedItem.unit && typeof selectedItem.unit === 'object' && selectedItem.unit.conversionFactor) {
                  if (updatedItem.unit === selectedItem.unit.secondary) {
                    convertedQty = value * selectedItem.unit.conversionFactor;
                  }
                }
                
                let finalPrice;
                if (convertedQty >= minWholesaleQty && wholesalePrice > 0) {
                  // Apply wholesale pricing
                  if (updatedItem.unit === selectedItem.unit?.base) {
                    finalPrice = wholesalePrice;
                  } else if (updatedItem.unit === selectedItem.unit?.secondary && selectedItem.unit?.conversionFactor) {
                    finalPrice = wholesalePrice * selectedItem.unit.conversionFactor;
                  } else {
                    finalPrice = wholesalePrice;
                  }
                } else {
                  // Apply regular sale pricing
                  if (updatedItem.unit === selectedItem.unit?.base) {
                    finalPrice = selectedItem.salePrice || 0;
                  } else if (updatedItem.unit === selectedItem.unit?.secondary && selectedItem.unit?.conversionFactor) {
                    finalPrice = (selectedItem.salePrice || 0) * selectedItem.unit.conversionFactor;
                  } else {
                    finalPrice = selectedItem.salePrice || 0;
                  }
                }
                
                updatedItem.price = finalPrice.toString();
                console.log(`Wholesale price calculation: qty=${value}, convertedQty=${convertedQty}, minWholesaleQty=${minWholesaleQty}, wholesalePrice=${wholesalePrice}, finalPrice=${finalPrice}`);
              }
            }
            
            if (field === 'qty' || field === 'price') {
              const qty = parseFloat(updatedItem.qty) || 0;
              const price = parseFloat(updatedItem.price) || 0;
              updatedItem.amount = qty * price;
              console.log(`Calculated amount: qty=${qty}, price=${price}, amount=${updatedItem.amount}`);
            }
            console.log(`Updated item ${index}:`, updatedItem);
            return updatedItem
          }
          return item
        })
      };
      console.log('Updated formData:', updated);
      return updated;
    })
  }

  // Add new row
  const addRow = () => {
    // Removed validation - users can add new rows without filling the last one
    setFormData(prev => ({
      ...prev,
      items: [...prev.items, { 
        id: Math.max(...prev.items.map(item => item.id), 0) + 1, 
        item: '', 
        qty: '', 
        unit: 'NONE', 
        customUnit: '', 
        price: '', 
        amount: 0 
      }]
    }))
  }

  // Remove row
  const removeRow = (index: number) => {
    if (formData.items.length > 1) {
      setFormData(prev => ({
        ...prev,
        items: prev.items.filter((_, i) => i !== index)
      }))
    }
  }



  // Save delivery challan
  const handleSave = async () => {
    if (!formData.customer.trim()) {
      setError('Customer name is required')
      return
    }

    if (formData.items.every(item => !item.item.trim())) {
      setError('At least one item is required')
      return
    }

    setIsLoading(true)
    setError('')

    try {
      const token = getToken();
      if (!token) {
        setError('User not authenticated');
        setIsLoading(false);
        return;
      }

      const challanPayload = {
        customerName: formData.customer,
        customerPhone: formData.phone,
        items: formData.items.filter(item => item.item.trim() && parseFloat(item.price) > 0),
        subtotal: subtotal,
        tax: taxAmount,
        total: grandTotal,
        status: 'Created',
        date: formData.invoiceDate,
        dueDate: formData.dueDate,
        refNo: formData.refNo,
        discount: discountAmount,
        discountType: formData.discountType,
        taxType: formData.taxType,
        description: formData.description
      };

      const result = await createDeliveryChallan(challanPayload, token);
      
      if (result.success) {
        setToast({ message: 'Delivery challan created successfully!', type: 'success' })
        setTimeout(() => {
          router.push('/dashboard/delivery-challan')
        }, 1500)
      } else {
        setError(result.message || 'Failed to create delivery challan')
      }
    } catch (error) {
      setToast({ message: 'Failed to save delivery challan', type: 'error' })
      console.error(error)
    } finally {
      setIsLoading(false)
    }
  }

  // Handle image upload
  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    if (file.size > 5 * 1024 * 1024) { // 5MB limit
      setToast({ message: 'Image size should be less than 5MB', type: 'error' });
      return;
    }
    
    setImageUploading(true);
    const reader = new FileReader();
    reader.onload = () => {
      setUploadedImage(reader.result as string);
      setImageUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const removeImage = () => setUploadedImage(null);

  // Fetch parties for suggestions
  const fetchCustomerSuggestions = async () => {
    const token = getToken();
    if (!token) return;
    try {
      const parties = await getCustomerParties(token);
      setCustomerSuggestions(parties || []);
    } catch {}
  };

  // Fetch items for suggestions
  const fetchItemSuggestions = async () => {
    const token = getToken();
    if (!token) return;
    try {
      const items = await getUserItems(token);
      console.log('Fetched items for suggestions:', items);
      setItemSuggestions(items || []);
    } catch (error) {
      console.error('Error fetching item suggestions:', error);
      setItemSuggestions([]);
    }
  };

  // Debug effect to log item suggestions changes
  useEffect(() => {
    console.log('Item suggestions updated:', itemSuggestions);
  }, [itemSuggestions]);

  // Fetch item suggestions on component mount
  useEffect(() => {
    console.log('Component mounted, fetching initial item suggestions...');
    fetchItemSuggestions();
  }, []);

  // Fetch party balance when customer changes
  useEffect(() => {
    const fetchBalance = async () => {
      if (!formData.customer) {
        setPartyBalance(null);
        return;
      }
      const token = getToken();
      if (!token) return;
      try {
        const balance = await getPartyBalance(formData.customer, token);
        setPartyBalance(balance);
      } catch (err) {
        setPartyBalance(null);
      }
    };
    fetchBalance();
  }, [formData.customer]);

  // Handle share functionality
  const handleShare = () => {
    setToast({ message: 'Share functionality to be implemented', type: 'error' })
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-2 sm:px-4 md:px-8">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <div className="w-full h-auto bg-white/90 rounded-2xl shadow-2xl border border-gray-100 overflow-hidden mx-auto my-6">
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 bg-white/90 border-b border-gray-200 flex justify-between items-center px-6 py-4">
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">Add Delivery Challan</h1>
          <button
            type="button"
            onClick={() => router.push('/dashboard/delivery-challan')}
            className="text-gray-400 hover:text-gray-600 text-2xl"
            aria-label="Cancel"
          >
            <AppIcon name="✕" className="w-5 h-5 inline-block align-[-4px]" />
          </button>
        </div>

        {/* Main Form */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          {/* Error Display */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <div className="flex items-center">
                <span className="text-red-600 mr-2"><AppIcon name="⚠️" className="w-5 h-5 inline-block align-[-4px]" /></span>
                <div className="text-red-800">{error}</div>
                <button 
                  onClick={() => setError('')}
                  className="ml-auto text-red-600 hover:text-red-800"
                >
                  <AppIcon name="✕" className="w-5 h-5 inline-block align-[-4px]" />
                </button>
              </div>
            </div>
          )}

          {/* Customer and Date Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {/* Left: Customer and Phone, consistent with sale add */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-blue-600 mb-2">Customer *</label>
                <div className="relative customer-search-container">
                  <input
                    type="text"
                    value={formData.customer}
                    onChange={(e) => {
                      setFormData(prev => ({ ...prev, customer: e.target.value }))
                      setSearchDropdownOpen(true)
                      setCustomerDropdownIndex(0); // Reset index when typing
                    }}
                    onFocus={() => {
                      fetchCustomerSuggestions();
                      setSearchDropdownOpen(true);
                      setCustomerDropdownIndex(0);
                    }}
                    onBlur={() => setTimeout(() => setSearchDropdownOpen(false), 200)}
                    className="w-full px-4 py-3 border-2 border-blue-200 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 focus:outline-none transition-all duration-200"
                    placeholder="Search or enter customer name"
                  />
                  {searchDropdownOpen && (
                    <div className="absolute left-0 right-0 mt-1 w-full z-50">
                      {customerSuggestions.length > 0 ? (
                        <ul className="bg-white border-2 border-blue-100 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                          {customerSuggestions
                            .filter((party: any) =>
                              party.name.toLowerCase().includes(formData.customer.toLowerCase()) ||
                              (party.phone && party.phone.includes(formData.customer))
                            )
                            .map((party: any, index: number) => (
                              <li
                                key={party._id || index}
                                className={`px-4 py-2 cursor-pointer transition-colors ${
                                  index === customerDropdownIndex 
                                    ? 'bg-blue-100 text-blue-700 font-semibold' 
                                    : 'hover:bg-blue-50 text-gray-700'
                                }`}
                                onMouseDown={() => {
                                  setFormData(prev => ({ ...prev, customer: party.name, phone: party.phone || '' }));
                                  setSearchDropdownOpen(false);
                                }}
                              >
                                {party.name} {party.phone && <span className={`text-xs ${index === customerDropdownIndex ? 'text-blue-500' : 'text-gray-400'}`}>({party.phone})</span>}
                              </li>
                            ))}
                        </ul>
                      ) : (
                        <div className="bg-white border-2 border-blue-100 rounded-lg shadow-lg px-4 py-2 text-gray-400">No customers found.</div>
                      )}
                    </div>
                  )}
                </div>
                {partyBalance !== null && (
                  <div className={`text-xs mt-1 font-semibold ${partyBalance < 0 ? 'text-red-600' : 'text-green-600'}`}>Balance: PKR {Math.abs(partyBalance).toLocaleString()}</div>
                )}
                {error && !formData.customer.trim() && (
                  <p className="text-xs text-red-500 mt-1">Customer is required</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Phone</label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                  onFocus={() => {
                    setSearchDropdownOpen(false);
                    setShowItemSuggestions({});
                  }}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 focus:outline-none"
                  placeholder="Phone number"
                />
              </div>
            </div>
            {/* Right: Invoice Date and Due Date vertically, small size */}
            <div className="flex flex-col gap-4 items-end justify-start">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Invoice Date</label>
                <input
                  type="date"
                  value={formData.invoiceDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, invoiceDate: e.target.value }))}
                  onFocus={() => {
                    setSearchDropdownOpen(false);
                    setShowItemSuggestions({});
                  }}
                  className="w-40 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Due Date</label>
                <input
                  type="date"
                  value={formData.dueDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, dueDate: e.target.value }))}
                  onFocus={() => {
                    setSearchDropdownOpen(false);
                    setShowItemSuggestions({});
                  }}
                  className="w-40 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                />
              </div>
            </div>
          </div>





          {/* Items Table Section */}
          <div className={`bg-white px-6 py-6 w-full rounded-b-2xl`}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-blue-800 flex items-center gap-2">
                <span><AppIcon name="🛒" className="w-5 h-5 inline-block align-[-4px]" /></span> Items
              </h2>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg shadow hover:bg-blue-700 transition-colors font-semibold text-sm hover:shadow-lg transform hover:scale-105"
              >
                <span className="text-xl">+</span> Add Row
              </button>
            </div>
                          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-gradient-to-br from-blue-50 to-gray-100">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10">
                                      <tr className="border-b border-gray-200 bg-blue-100">
                    <th className="text-left py-3 px-2 font-semibold text-gray-700 w-8">#</th>
                    <th className="text-left py-3 px-2 font-semibold text-gray-700">ITEM</th>
                    <th className="text-left py-3 px-2 font-semibold text-gray-700 w-20">QTY</th>
                    <th className="text-left py-3 px-2 font-semibold text-gray-700 w-32">UNIT</th>
                    <th className="text-left py-3 px-2 font-semibold text-gray-700 w-32">PRICE/UNIT</th>
                    <th className="text-left py-3 px-2 font-semibold text-gray-700 w-32">AMOUNT</th>
                    <th className="text-left py-3 px-2 font-semibold text-gray-700 w-8"></th>
                  </tr>
                </thead>
                <tbody>
                  {formData.items.map((item, index) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      index={index}
                      handleItemChange={updateItem}
                      showItemSuggestions={showItemSuggestions}
                      setShowItemSuggestions={setShowItemSuggestions}
                      itemSuggestions={itemSuggestions}
                      deleteRow={removeRow}
                      formData={formData}
                      fetchItemSuggestions={fetchItemSuggestions}
                      addRow={addRow}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>



          {/* Image Upload & Description Section */}
          <div className="bg-gray-50 px-6 py-6 w-full">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Add Image</label>
                <div className="flex items-center gap-4">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                    id="imageUpload"
                    disabled={imageUploading}
                  />
                  <label
                    htmlFor="imageUpload"
                    className={`flex items-center justify-center gap-2 px-4 py-2 border-2 border-dashed rounded-lg cursor-pointer transition-all duration-200 ${
                      imageUploading
                        ? 'border-blue-300 bg-blue-50 text-blue-700 cursor-not-allowed'
                        : uploadedImage 
                        ? 'border-green-500 bg-green-50 text-green-700' 
                        : 'border-gray-300 text-gray-600 hover:border-gray-400 hover:bg-gray-50'
                    }`}
                  >
                    <span>{imageUploading ? '⏳' : uploadedImage ? '✅' : '🖼️'}</span>
                    <span className="font-medium">
                      {imageUploading ? 'Uploading...' : uploadedImage ? 'Image Added' : 'Add Image'}
                    </span>
                  </label>
                  {uploadedImage && (
                    <button
                      type="button"
                      onClick={removeImage}
                      className="flex items-center gap-2 px-3 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-all duration-200"
                    >
                      <span><AppIcon name="🗑️" className="w-5 h-5 inline-block align-[-4px]" /></span>
                      <span className="font-medium">Remove</span>
                    </button>
                  )}
                </div>
                {uploadedImage && (
                  <div className="mt-4">
                    <img
                      src={uploadedImage}
                      alt="Uploaded preview"
                      className="max-w-full sm:max-w-xs max-h-32 object-cover border border-gray-300 rounded-lg shadow-sm"
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description / Notes</label>
                <textarea
                  value={formData.description}
                  onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Add any additional notes or description for this delivery challan..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  rows={4}
                />
              </div>
            </div>
          </div>

          {/* Summary Section */}
          <div className="bg-white px-6 py-8 w-full rounded-xl shadow-sm mt-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
              {/* Discount */}
              <div>
                <label className="block text-sm font-semibold text-blue-700 mb-2 flex items-center gap-1">
                  <span><AppIcon name="💸" className="w-5 h-5 inline-block align-[-4px]" /></span> Discount
                </label>
                <div className="flex flex-row items-center gap-2">
                  <div className="flex flex-col flex-1">
                    <div className="flex flex-row gap-2">
                      <input
                        type="number"
                        name="discount"
                        value={formData.discount}
                        onChange={e => setFormData(prev => ({ ...prev, discount: Number(e.target.value) }))}
                        className="w-24 h-11 px-3 border-2 border-blue-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200"
                      />
                      <CustomDropdown
                        options={[
                          { value: '%', label: '%' },
                          { value: 'PKR', label: '(PKR)' },
                        ]}
                        value={formData.discountType}
                        onChange={e => setFormData(prev => ({ ...prev, discountType: e }))}
                        className="w-28 min-w-[72px] mb-1 h-11 border-2 border-blue-100 rounded-lg"
                        dropdownIndex={discountDropdownIndex}
                        setDropdownIndex={setDiscountDropdownIndex}
                        optionsCount={2}
                      />
                    </div>
                    <div className="text-xs text-gray-500 min-h-[24px] mt-1">
                      {formData.discount && !isNaN(Number(formData.discount)) ? (
                        <>
                          Discount: 
                          {formData.discountType === '%'
                            ? `${formData.discount}% = PKR ${(subtotal * formData.discount / 100).toFixed(2)}`
                            : `PKR ${Number(formData.discount).toFixed(2)}`}
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
              {/* Tax */}
              <div>
                <label className="block text-sm font-semibold text-blue-700 mb-2 flex items-center gap-1">
                  <span><AppIcon name="🧾" className="w-5 h-5 inline-block align-[-4px]" /></span> Tax
                </label>
                <div className="flex flex-row items-center gap-2">
                  <input
                    type="number"
                    name="tax"
                    value={formData.tax}
                    onChange={e => setFormData(prev => ({ ...prev, tax: e.target.value }))}
                    className="w-24 h-11 px-3 border-2 border-blue-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200"
                  />
                  <CustomDropdown
                    options={[
                      { value: '%', label: '%' },
                      { value: 'PKR', label: '(PKR)' },
                    ]}
                    value={formData.taxType}
                    onChange={e => setFormData(prev => ({ ...prev, taxType: e }))}
                    className="w-28 min-w-[72px] mb-1 h-11 border-2 border-blue-100 rounded-lg"
                    dropdownIndex={taxDropdownIndex}
                    setDropdownIndex={setTaxDropdownIndex}
                    optionsCount={2}
                  />
                </div>
                <div className="text-xs text-gray-500 min-h-[24px] mt-1">
                  {formData.tax && !isNaN(Number(formData.tax)) ? (
                    <>
                      Tax: {formData.taxType === '%'
                        ? `${formData.tax}% = PKR ${((subtotal - (formData.discountType === '%' ? (subtotal * formData.discount / 100) : Number(formData.discount))) * Number(formData.tax) / 100).toFixed(2)}`
                        : `PKR ${Number(formData.tax).toFixed(2)}`}
                    </>
                  ) : null}
                </div>
              </div>
              {/* Payment Type (optional, can be left out if not in sale order) */}
              <div>
                <label className="block text-sm font-semibold text-blue-700 mb-2 flex items-center gap-1">
                  <span><AppIcon name="💳" className="w-5 h-5 inline-block align-[-4px]" /></span> Payment Type
                </label>
                <div className="flex flex-col">
                  <PaymentMethodDropdown
                    value="Credit"
                    onChange={(val) => {
                      // Handle different payment method types
                      if (val === 'Cash' || val === 'Cheque') {
                        // Update form data if needed
                        console.log('Payment method changed to:', val);
                      } else {
                        // Bank account selected - find the bank account ID
                        const bankAccount = bankAccounts.find(bank => bank.accountDisplayName === val);
                        if (bankAccount) {
                          console.log('Bank account selected:', bankAccount);
                        } else {
                          console.log('Payment method changed to:', val);
                        }
                      }
                    }}
                    bankAccounts={bankAccounts}
                    className="mb-1 border-2 border-blue-100 rounded-lg h-11"
                    dropdownIndex={paymentTypeDropdownIndex}
                    setDropdownIndex={setPaymentTypeDropdownIndex}
                    onBankAccountAdded={refetchBankAccounts}
                  />
                  <div className="text-xs text-gray-500 min-h-[24px] mt-1"></div>
                </div>
              </div>
              {/* Totals */}
              <div className="md:col-span-1 flex flex-col items-end gap-2">
                <div className="bg-gradient-to-r from-blue-100 to-blue-50 border border-blue-200 rounded-xl px-8 py-4 text-right shadow w-full min-w-[220px]">
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>Sub Total</span>
                      <span>PKR {subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>Discount</span>
                      <span>- PKR {(formData.discountType === '%' ? (subtotal * formData.discount / 100) : Number(formData.discount)).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>Tax</span>
                      <span>+ PKR {(formData.taxType === '%' ? ((subtotal - (formData.discountType === '%' ? (subtotal * formData.discount / 100) : Number(formData.discount))) * Number(formData.tax) / 100) : Number(formData.tax)).toFixed(2)}</span>
                    </div>
                    <div className="border-t border-blue-200 my-2"></div>
                    <div className="flex justify-between text-lg font-bold text-blue-900">
                      <span>Grand Total</span>
                      <span>PKR {(subtotal - (formData.discountType === '%' ? (subtotal * formData.discount / 100) : Number(formData.discount)) + (formData.taxType === '%' ? ((subtotal - (formData.discountType === '%' ? (subtotal * formData.discount / 100) : Number(formData.discount))) * Number(formData.tax) / 100) : Number(formData.tax))).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
        {/* Submit Button */}
        <div className="flex justify-end gap-4 px-6 py-6 bg-gray-50 border-t border-gray-200 w-full">
          <button
            type="button"
            onClick={handleSave}
            disabled={isLoading || !formData.customer.trim()}
            className={`px-8 py-3 rounded-lg font-medium transition-colors flex items-center space-x-2 ${isLoading ? 'bg-gray-400 text-white cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
          >
            {isLoading ? (
              <>
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Saving...</span>
              </>
            ) : (
              <>
                <span>Save</span>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}