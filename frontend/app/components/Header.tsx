'use client';

import { useRouter } from 'next/navigation';
import AppIcon from './AppIcon';
import { useEffect, useState, useContext } from 'react';
import { performLogout } from '../../lib/logout';
import { SidebarContext } from '../contexts/SidebarContext';
import { Menu } from 'lucide-react';

export default function Header() {
  const [businessName, setBusinessName] = useState('My Business');
  const router = useRouter();
  const { isMobileSidebarOpen, setIsMobileSidebarOpen } = useContext(SidebarContext);

  useEffect(() => {
    const name = localStorage.getItem('businessName');
    if (name) setBusinessName(name);
  }, []);

  const handleLogout = async () => {
    await performLogout();
  };

  return (
    <header className="bg-white shadow-sm border-b border-gray-200 px-4 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          {/* Hamburger Menu Button for Mobile */}
          <button
            onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
            className="lg:hidden p-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Toggle mobile menu"
          >
            <Menu className="w-6 h-6 text-gray-600" />
          </button>
          
          <img src="/tradedesk-icon.svg" alt="Logo" className="w-8 h-8 object-contain rounded-lg bg-white" />
          <div>
            <h1 className="font-semibold text-gray-900">{businessName}</h1>
            <p className="text-xs text-gray-500">Business Dashboard</p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button className="p-2 hover:bg-gray-100 rounded-lg"><AppIcon name="🔔" className="w-5 h-5 inline-block align-[-4px]" /></button>
          <button
            onClick={handleLogout}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <AppIcon name="🚪" className="w-5 h-5 inline-block align-[-4px]" />
          </button>
        </div>
      </div>
    </header>
  );
}
