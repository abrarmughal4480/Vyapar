'use client'

import { useEffect, useState } from 'react'
import AppIcon from '../../components/AppIcon'

type Item = {
  _id: string
  name: string
  category?: string
  stock?: number
  salePrice?: number
  purchasePrice?: number
  minStock?: number
  unit?: { base?: string }
}

export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const token = localStorage.getItem('token')
        const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'
        const res = await fetch(`${api}/items`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Failed to load inventory')
        setItems(Array.isArray(data.data) ? data.data : [])
      } catch (e: any) {
        setError(e.message || 'Failed to load inventory')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const stockOf = (i: Item) => Number(i.stock || 0)
  const statusOf = (i: Item) =>
    stockOf(i) <= 0 ? 'Out of Stock' : stockOf(i) <= Number(i.minStock || 5) ? 'Low Stock' : 'In Stock'
  const totalValue = items.reduce((sum, i) => sum + stockOf(i) * Number(i.purchasePrice || 0), 0)

  const stats = [
    { label: 'Total Products', value: items.length, icon: '📦' },
    { label: 'In Stock', value: items.filter((i) => statusOf(i) === 'In Stock').length, icon: '✅' },
    { label: 'Low Stock', value: items.filter((i) => statusOf(i) === 'Low Stock').length, icon: '⚠️' },
    { label: 'Stock Value', value: `PKR ${totalValue.toLocaleString()}`, icon: '💰' },
  ]

  return (
    <div className="p-4 sm:p-6">
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">Inventory</h1>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stats.map((s) => (
          <div key={s.label} className="bg-white border border-gray-200 p-5 rounded-xl">
            <div className="text-gray-400 mb-3"><AppIcon name={s.icon} /></div>
            <div className="text-2xl font-semibold text-gray-900">{s.value}</div>
            <div className="text-sm text-gray-500">{s.label}</div>
          </div>
        ))}
      </div>
      <div className="bg-white border border-gray-200 rounded-xl">
        <div className="p-4 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900">Products</h2>
        </div>
        {loading ? (
          <p className="p-4 text-gray-500">Loading inventory...</p>
        ) : error ? (
          <p className="p-4 text-red-600">{error}</p>
        ) : items.length === 0 ? (
          <p className="p-4 text-gray-500">No items yet. Add items from the Items page.</p>
        ) : (
          <div className="divide-y divide-gray-200">
            {items.map((item) => (
              <div key={item._id} className="p-4 hover:bg-gray-50">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-medium text-gray-900">{item.name}</h3>
                    <p className="text-sm text-gray-500">{item.category || 'General'}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-gray-900">PKR {Number(item.salePrice || 0).toLocaleString()}</div>
                    <div className={`text-xs px-2 py-1 rounded-full inline-block ${statusOf(item) === 'In Stock' ? 'bg-green-100 text-green-800' : statusOf(item) === 'Low Stock' ? 'bg-orange-100 text-orange-800' : 'bg-red-100 text-red-800'}`}>
                      {stockOf(item)} {item.unit?.base || 'units'} · {statusOf(item)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
