"use client";
import React from 'react';
import AppIcon from '../../components/AppIcon';

export default function BackupRestorePage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="text-6xl mb-4"><AppIcon name="💾" className="w-5 h-5 inline-block align-[-4px]" /></div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Coming Soon</h1>
        <p className="text-lg text-gray-600 mb-4">Backup & Restore feature is under development</p>
        <p className="text-sm text-gray-500">We're working hard to bring you a secure data backup and restoration system</p>
      </div>
    </div>
  );
}
