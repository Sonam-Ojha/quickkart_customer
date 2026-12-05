import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingBag, ChevronRight, Clock, CheckCircle2, XCircle, Loader2, Package } from 'lucide-react'
import api from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { useLoginUi } from '@/store/loginUiStore'

const STATUS_META: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending:          { label: 'Order Placed',     color: 'text-orange-500 bg-orange-50',  icon: <Clock size={13} /> },
  confirmed:        { label: 'Confirmed',         color: 'text-blue-600 bg-blue-50',      icon: <CheckCircle2 size={13} /> },
  preparing:        { label: 'Preparing',         color: 'text-purple-600 bg-purple-50',  icon: <Package size={13} /> },
  out_for_delivery: { label: 'Out for Delivery',  color: 'text-teal-600 bg-teal-50',      icon: <Package size={13} /> },
  delivered:        { label: 'Delivered',         color: 'text-green-600 bg-green-50',    icon: <CheckCircle2 size={13} /> },
  cancelled:        { label: 'Cancelled',         color: 'text-red-500 bg-red-50',        icon: <XCircle size={13} /> },
}

interface OrderSummary {
  id: number
  status: string
  total: number
  created_at?: string
  createdAt?: string
  orderType?: string
  items?: { itemName?: string | null; product?: { name: string } | null }[]
  printJob?: { files?: { name: string }[] } | null
}

const orderDateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
})

export default function OrdersPage() {
  const token       = useAuthStore((s) => s.token)
  const hasHydrated = useAuthStore((s) => s._hasHydrated)
  const [orders, setOrders]   = useState<OrderSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')

  const fetchOrders = () => {
    if (!token) { setLoading(false); return }
    setLoading(true)
    setError('')
    api.get<OrderSummary[]>('/orders')
      .then((r) => setOrders(r.data))
      .catch((err) => {
        if (err?.response?.status === 401) return // interceptor auto-logs out
        setError(err?.response?.data?.message ?? 'Failed to load orders')
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (!hasHydrated) return
    fetchOrders()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, hasHydrated])

  if (!hasHydrated || loading) return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <Loader2 size={28} className="animate-spin text-primaryOrange" />
    </div>
  )

  if (!token) return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 text-center px-6">
      <div className="w-16 h-16 bg-orangeTint rounded-full flex items-center justify-center">
        <ShoppingBag size={28} className="text-primaryOrange" />
      </div>
      <p className="font-inter font-bold text-ink text-lg">Login to see your orders</p>
      <button onClick={() => useLoginUi.getState().open()} className="h-10 px-6 bg-primaryOrange text-white rounded-btn font-inter font-semibold text-sm flex items-center">
        Login
      </button>
    </div>
  )

  if (loading) return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <Loader2 size={28} className="animate-spin text-primaryOrange" />
    </div>
  )

  if (error) return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-center px-6">
      <p className="font-jakarta text-muted">{error}</p>
      <button onClick={fetchOrders} className="h-9 px-5 bg-primaryOrange text-white rounded-btn font-inter font-semibold text-sm">
        Retry
      </button>
    </div>
  )

  if (orders.length === 0) return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-center px-6">
      <div className="w-16 h-16 bg-orangeTint rounded-full flex items-center justify-center">
        <ShoppingBag size={28} className="text-primaryOrange" />
      </div>
      <p className="font-inter font-bold text-ink text-lg">No orders yet</p>
      <p className="font-jakarta text-muted text-sm">Your past orders will appear here</p>
      <Link to="/home" className="h-10 px-6 bg-primaryOrange text-white rounded-btn font-inter font-semibold text-sm flex items-center">
        Shop Now
      </Link>
    </div>
  )

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <h1 className="font-inter font-bold text-ink text-2xl mb-5">My Orders</h1>
      <div className="space-y-3">
        {orders.map((order) => {
          const meta = STATUS_META[order.status] ?? STATUS_META.pending
          const names = order.orderType === 'print'
            ? (order.printJob?.files ?? []).map(file => file.name || 'Document')
            : (order.items ?? []).map(item => item.itemName || item.product?.name || 'Item')
          const itemSummary = names.slice(0, 2).join(', ') || (order.orderType === 'print' ? 'Print order' : 'Item details unavailable')
          const more = names.length - 2
          const date = new Date(order.created_at ?? order.createdAt ?? '')
          return (
            <Link key={order.id} to={`/orders/${order.id}`}
              className="block bg-white rounded-2xl border border-border p-4 hover:border-primaryOrange/40 hover:shadow-sm transition-all">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="font-inter text-sm font-semibold text-ink">Order #{order.id}</span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-inter font-semibold ${meta.color}`}>
                      {meta.icon} {meta.label}
                    </span>
                  </div>
                  <p className="font-jakarta text-muted text-xs truncate">
                    {itemSummary}{more > 0 ? ` +${more} more` : ''}
                  </p>
                  {Number.isFinite(date.getTime()) && (
                    <time dateTime={date.toISOString()} className="block font-jakarta text-xs text-muted mt-1">
                      {orderDateFormat.format(date)}
                    </time>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-inter font-bold text-ink text-base">₹{order.total}</span>
                  <ChevronRight size={16} className="text-muted" />
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
