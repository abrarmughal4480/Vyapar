'use client';
import React from 'react';
import {
  Home, Users, Package, Wallet, ClipboardList, BarChart3, Truck, ShoppingCart,
  Receipt, ArrowDownCircle, ArrowUpCircle, Landmark, TrendingUp, RefreshCw,
  Download, Upload, Plus, Search, Settings, FileText, Calendar, Bell, Mail,
  Phone, MapPin, Star, Check, X, AlertTriangle, Info, Trash2, Edit, Eye,
  Printer, Share2, Copy, Lock, Key, CreditCard, Banknote, Boxes, Store,
  CircleDollarSign, Percent, Tag, Filter, ChevronRight, ArrowRight, Clock,
  Shield, Zap, Heart, Globe, Camera, Image, Link, Save, LogOut, User,
  Building2, Calculator, BookOpen, Award, Target, Layers, Grid, List,
} from 'lucide-react';

const map: Record<string, any> = {
  '🏠': Home, '👥': Users, '👤': User, '📦': Package, '💰': Wallet, '📋': ClipboardList,
  '📊': BarChart3, '🚚': Truck, '🛒': ShoppingCart, '🧾': Receipt, '💸': ArrowDownCircle,
  '🏦': Landmark, '📈': TrendingUp, '🔄': RefreshCw, '📥': Download, '📤': Upload,
  '➕': Plus, '🔍': Search, '⚙️': Settings, '📄': FileText, '📅': Calendar, '🔔': Bell,
  '📧': Mail, '📱': Phone, '📍': MapPin, '⭐': Star, '✅': Check, '✔️': Check, '❌': X,
  '⚠️': AlertTriangle, 'ℹ️': Info, '🗑️': Trash2, '✏️': Edit, '👁️': Eye, '🖨️': Printer,
  '🔗': Link, '📋 ': ClipboardList, '🔒': Lock, '🔑': Key, '💳': CreditCard, '💵': Banknote,
  '🏪': Store, '⬆️': ArrowUpCircle, '⬇️': ArrowDownCircle, '🏷️': Tag, '🕐': Clock,
  '🛡️': Shield, '⚡': Zap, '❤️': Heart, '🌐': Globe, '📷': Camera, '🖼️': Image,
  '💾': Save, '🚪': LogOut, '🏢': Building2, '🧮': Calculator, '📚': BookOpen,
  '🏆': Award, '🎯': Target, '📉': TrendingUp, '💹': TrendingUp, '🎉': Check,
  '✨': Star, '🔥': Zap, '💡': Info, '📌': MapPin, '📝': FileText, '🗂️': Layers,
  '📁': Layers, '🔖': Tag, '🎁': Award, '👍': Check, '🙏': Heart, '😊': User,
  '🚀': Zap, '🔧': Settings, '🛠️': Settings, '📞': Phone, '✉️': Mail, '🏷': Tag,
  '💲': CircleDollarSign, '🧑': User, '👨': User, '👩': User, '🏬': Store,
  '📦 ': Package, '👕': Tag, '🍔': Store, '🚫': X, '📡': Globe, '💥': AlertTriangle, '🎯': Target, '🧰': Settings, '🔐': Lock, '📲': Phone, '💻': Grid, '🖥️': Grid,
};

export default function AppIcon({ name, className = 'w-5 h-5' }: { name?: string; className?: string }) {
  const Icon = (name && map[name]) || CircleDollarSign;
  return <Icon className={className} aria-hidden="true" />;
}
