import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  ArrowLeft, Plus, Minus, Trash2, ShoppingBag, CheckCircle,
  Clock, ChevronRight, ShieldCheck,
  Banknote, CreditCard, Loader2, MapPin,
} from 'lucide-react'

type PaymentMethod = 'cod' | 'razorpay'
const PAYMENT_OPTS: { id: PaymentMethod; label: string; sub: string; icon: React.ReactNode }[] = [
  { id: 'cod',      label: 'Cash on Delivery', sub: 'Pay when order arrives',         icon: <Banknote size={18} className="text-green-600" /> },
  { id: 'razorpay', label: 'Pay Online',       sub: 'Cards, UPI, NetBanking & more',  icon: <CreditCard size={18} className="text-blue-600" /> },
]
import { useCartStore } from '@/store/cartStore'
import { useCartUi } from '@/store/cartUiStore'
import ProductImage from '@/components/ui/ProductImage'
import { useOrderStore } from '@/store/orderStore'
import { useAuthStore } from '@/store/authStore'
import api from '@/lib/api'
import { useLocationStore } from '@/store/locationStore'
import LocationModal from '@/components/location/LocationModal'
import { useActiveOrderStore } from '@/store/activeOrderStore'

const DELIVERY_FEE    = 25
const FREE_DELIVERY   = 99
const HANDLING_CHARGE = 5

export default function CartDrawer() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const isOpen   = useCartUi((s) => s.isOpen)
  const close    = useCartUi((s) => s.close)

  const items      = useCartStore((s) => s.items)
  const increment  = useCartStore((s) => s.increment)
  const decrement  = useCartStore((s) => s.decrement)
  const removeLine = useCartStore((s) => s.removeLine)
  const clear      = useCartStore((s) => s.clear)
  const subtotal   = useCartStore((s) => s.subtotal())
  const mrpTotal   = useCartStore((s) => s.mrpTotal())
  const savings    = useCartStore((s) => s.savings())
  const recordOrder = useOrderStore((s) => s.recordOrder)
  const setAuth     = useAuthStore((s) => s.setAuth)
  const location    = useLocationStore((s) => s.current)

  const [success, setSuccess]           = useState(false)
  const [placedTotal, setPlacedTotal]   = useState(0)
  const [showAuth, setShowAuth]         = useState(false)
  const [step, setStep]                 = useState<'input' | 'otp' | 'payment'>('input')
  const [phone, setPhone]               = useState('')
  const [otp, setOtp]                   = useState(['', '', '', '', '', ''])
  const [otpSending, setOtpSending]     = useState(false)
  const [otpError, setOtpError]         = useState('')
  const [devOtp, setDevOtp]             = useState<string | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod')
  const [placing, setPlacing]           = useState(false)
  const [locOpen, setLocOpen]           = useState(false)
  const timerRef    = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scrollRef   = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const phoneInputRef = useRef<HTMLInputElement>(null)
  const otpRefs = useRef<Array<HTMLInputElement | null>>([])

  const itemList    = Object.values(items)
  const deliveryFee = subtotal >= FREE_DELIVERY ? 0 : DELIVERY_FEE
  const grandTotal  = subtotal + deliveryFee + HANDLING_CHARGE
  const hasDeliveryLocation = location?.lat != null && location?.lng != null
  const deliveryAddress = location && [
    location.formattedAddress || location.area || location.label,
    location.formattedAddress ? location.city : undefined,
    location.pincode,
  ].filter(Boolean).join(', ')

  useEffect(() => {
    if (!isOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (placing) return
      if (locOpen) setLocOpen(false)
      else if (showAuth && step === 'otp') setStep('input')
      else if (showAuth) setShowAuth(false)
      else close()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [isOpen, close, showAuth, step, locOpen, placing])

  useEffect(() => {
    if (isOpen) {
      scrollRef.current?.scrollTo(0, 0)
      closeBtnRef.current?.focus()
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) {
      setSuccess(false)
      setShowAuth(false)
      setLocOpen(false)
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
    }
  }, [isOpen])

  useEffect(() => {
    if (showAuth) {
      setOtpError('')
      // Already logged in → skip straight to payment, no OTP again.
      if (useAuthStore.getState().isAuthenticated()) {
        setStep('payment')
        return
      }
      setStep('input')
      setTimeout(() => phoneInputRef.current?.focus(), 50)
    } else {
      setPhone('')
      setOtp(['', '', '', '', '', ''])
      setStep('input'); setOtpError('')
    }
  }, [showAuth])

  useEffect(() => {
    if (showAuth && step === 'otp') otpRefs.current[0]?.focus()
  }, [showAuth, step])

  useEffect(() => { close() }, [pathname, close])
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current) }, [])

  const goShop = () => { close(); navigate('/home') }

  const openCheckout = () => {
    if (itemList.length === 0) return
    setShowAuth(true)
  }

  const orderItems = itemList.map(i => ({ id: i.id, product_id: i.id, price: i.price, qty: i.qty }))

  const handleOrderSuccess = (orderId?: number) => {
    recordOrder(itemList, grandTotal)
    useActiveOrderStore.getState().refresh()
    setPlacedTotal(grandTotal)
    setShowAuth(false)
    setSuccess(true)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      clear()
      close()
      if (orderId) navigate(`/orders/${orderId}`)
    }, 1800)
  }

  const placeOrder = async () => {
    if (itemList.length === 0 || success || placing) return
    // A location is only required here, at checkout. The backend fulfils from
    // the store whose radius covers it (and refuses when none does).
    const cur = useLocationStore.getState().current
    if (cur?.lat == null || cur?.lng == null) {
      setOtpError('Please set your delivery location to place the order.')
      setLocOpen(true)
      return
    }
    const userId = useAuthStore.getState().user?.id
    const delivery = {
      lat: cur.lat,
      lng: cur.lng,
      address_id: userId != null && cur.addressUserId === String(userId) ? cur.addressId : undefined,
    }
    setPlacing(true); setOtpError('')

    try {
      if (paymentMethod === 'cod') {
        const { data: placed } = await api.post('/orders', {
          items:           orderItems,
          payment_method:  'cod',
          delivery_fee:    deliveryFee,
          handling_charge: HANDLING_CHARGE,
          ...delivery,
        })
        handleOrderSuccess(placed?.id)

      } else {
        // Razorpay — create order → open checkout → verify
        const { data: rzpData } = await api.post('/payments/razorpay/create', { items: orderItems, amount: grandTotal, ...delivery })

        // Load Razorpay script if not already loaded
        if (!(window as any).Razorpay) {
          await new Promise<void>((resolve, reject) => {
            const s = document.createElement('script')
            s.src = 'https://checkout.razorpay.com/v1/checkout.js'
            s.onload = () => resolve()
            s.onerror = () => reject(new Error('Failed to load Razorpay'))
            document.body.appendChild(s)
          })
        }

        await new Promise<void>((resolve, reject) => {
          const rzp = new (window as any).Razorpay({
            key:         rzpData.key,
            amount:      rzpData.amount,
            currency:    'INR',
            name:        'Jhatpats',
            description: 'Order Payment',
            order_id:    rzpData.razorpay_order_id,
            handler: async (response: any) => {
              try {
                const { data: verified } = await api.post('/payments/razorpay/verify', {
                  razorpay_order_id:   response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature:  response.razorpay_signature,
                  items:               orderItems,
                  delivery_fee:        deliveryFee,
                  handling_charge:     HANDLING_CHARGE,
                  ...delivery,
                })
                handleOrderSuccess(verified?.id)
                resolve()
              } catch (err: any) {
                reject(new Error(err?.response?.data?.message ?? 'Payment verification failed'))
              }
            },
            modal: {
              ondismiss: () => reject(new Error('Payment cancelled')),
            },
            theme: { color: '#f97316' },
          })
          rzp.open()
        })
      }
    } catch (e: any) {
      // Session expired on the server → log out and ask for OTP once more.
      if (e?.response?.status === 401) {
        useAuthStore.getState().logout()
        setStep('input')
        setOtpError('Your session expired. Please log in again.')
        setTimeout(() => phoneInputRef.current?.focus(), 50)
        return
      }
      // Prefer the server's reason (e.g. "Delivery is not available at this address").
      setOtpError(e?.response?.data?.message ?? e?.message ?? 'Failed to place order. Try again.')
    } finally {
      setPlacing(false)
    }
  }

  const handleContinue = async () => {
    if (phone.length !== 10) return
    setOtpSending(true); setOtpError(''); setDevOtp(null)
    try {
      const { data } = await api.post('/otp/send', { mobile: phone })
      if (data.devOtp) setDevOtp(data.devOtp)
      setOtp(['', '', '', '', '', ''])
      setStep('otp')
    } catch (e: any) {
      setOtpError(e?.response?.data?.message ?? 'Failed to send OTP')
    } finally {
      setOtpSending(false)
    }
  }

  const otpValue = otp.join('')

  const handleVerify = async () => {
    if (otpValue.length !== 6) return
    setOtpSending(true); setOtpError('')
    try {
      const res = await api.post('/auth/otp-login', { mobile: phone, otp: otpValue })
      setAuth(
        { id: res.data.user.id, name: res.data.user.name, phone, mobile: phone, walletBalance: res.data.user.walletBalance ?? 0 },
        res.data.token,
      )
      setStep('payment')
    } catch (e: any) {
      setOtpError(e?.response?.data?.message ?? 'Invalid OTP')
      setOtp(['', '', '', '', '', ''])
      otpRefs.current[0]?.focus()
    } finally {
      setOtpSending(false)
    }
  }

  const setOtpDigit = (i: number, val: string) => {
    const d = val.replace(/\D/g, '').slice(-1)
    setOtp((prev) => { const n = [...prev]; n[i] = d; return n })
    if (d && i < 5) otpRefs.current[i + 1]?.focus()
  }

  return (
    <>
    <LocationModal open={locOpen} inCheckout onClose={() => { setLocOpen(false); setOtpError('') }} />
    <>
      {/* Backdrop */}
      <div
        onClick={close}
        className={`fixed inset-0 z-[60] bg-black/50 transition-opacity duration-300 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Panel */}
      <aside
        role="dialog"
        aria-label="Cart"
        aria-hidden={!isOpen}
        className={`fixed top-0 right-0 z-[70] h-full w-full max-w-md bg-appBackground flex flex-col transition-transform duration-300 ease-out ${
          // Shadow only while open — off-screen it bleeds a grey strip onto the page edge.
          isOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 h-16 bg-white border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <button
              ref={closeBtnRef}
              onClick={close}
              aria-label="Close cart"
              className="w-9 h-9 -ml-1.5 flex items-center justify-center rounded-full hover:bg-inputFill transition-colors"
            >
              <ArrowLeft size={20} className="text-ink" />
            </button>
            <h2 className="font-inter font-bold text-ink text-lg">My Cart</h2>
          </div>
          {itemList.length > 0 && !success && (
            <button
              onClick={clear}
              className="flex items-center gap-1 text-textSecondary hover:text-error font-inter font-semibold text-sm transition-colors"
            >
              <Trash2 size={15} /> Clear
            </button>
          )}
        </div>

        {/* Success state */}
        {success ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-8">
            <div className="w-20 h-20 bg-successBg rounded-full flex items-center justify-center mb-5">
              <CheckCircle size={44} className="text-success" />
            </div>
            <h3 className="font-inter font-bold text-ink text-2xl mb-2">Order Placed!</h3>
            <p className="font-jakarta text-textSecondary mb-5">
              Delivery in <span className="text-deepTeal font-semibold">10 minutes</span>
            </p>
            <div className="bg-inputFill rounded-card px-6 py-4">
              <p className="font-jakarta text-xs text-textSecondary">Order Total</p>
              <p className="font-inter font-extrabold text-3xl text-ink mt-1">₹{placedTotal.toFixed(0)}</p>
            </div>
          </div>
        ) : itemList.length === 0 ? (
          /* Empty state */
          <div className="flex-1 flex flex-col items-center justify-center text-center px-8">
            <div className="w-24 h-24 rounded-full bg-orangeTint flex items-center justify-center mb-6">
              <ShoppingBag size={46} className="text-primaryOrange" />
            </div>
            <h3 className="font-inter font-bold text-ink text-xl mb-2">Your cart is empty</h3>
            <p className="font-jakarta text-textSecondary text-sm mb-7">
              Add items to get started — delivered in 10 minutes
            </p>
            <button
              onClick={goShop}
              className="h-11 px-8 bg-primaryOrange text-white rounded-btn shadow-cta font-inter font-bold text-sm hover:bg-orangeDark transition-colors"
            >
              Start Shopping
            </button>
          </div>
        ) : (
          <>
            <div ref={scrollRef} className="flex-1 overflow-y-auto no-scrollbar px-4 py-4 space-y-4">
              {savings > 0 && (
                <div className="flex items-center justify-between bg-successBg rounded-card px-4 py-2.5">
                  <span className="font-inter font-semibold text-success text-sm">Your total savings</span>
                  <span className="font-inter font-bold text-success text-sm">₹{savings.toFixed(0)}</span>
                </div>
              )}

              <div className="bg-cardSurface rounded-card border border-border overflow-hidden">
                <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
                  <div className="w-9 h-9 rounded-full bg-tealTint flex items-center justify-center shrink-0">
                    <Clock size={18} className="text-deepTeal" />
                  </div>
                  <div className="leading-tight">
                    <p className="font-inter font-bold text-ink text-sm">Delivery in 10 minutes</p>
                    <p className="font-jakarta text-xs text-muted">
                      Shipment of {itemList.length} item{itemList.length > 1 ? 's' : ''}
                    </p>
                  </div>
                </div>

                {itemList.map((item, idx) => (
                  <div key={item.id} className={`flex items-center gap-3 px-4 py-3 ${idx < itemList.length - 1 ? 'border-b border-border' : ''}`}>
                    <ProductImage
                      src={item.img}
                      images={item.images}
                      alt={item.name}
                      category={item.category}
                      className="w-12 h-12 rounded-btn shrink-0"
                      imgClassName="object-contain p-1"
                      emojiSize="text-2xl"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-jakarta text-sm text-ink line-clamp-2 leading-snug">{item.name}</p>
                      <p className="font-jakarta text-xs text-muted mt-0.5">{item.weight}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="font-inter font-bold text-ink text-sm">₹{item.price}</span>
                        {item.originalPrice > item.price && (
                          <span className="font-inter text-2xs text-muted line-through">₹{item.originalPrice}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center bg-primaryOrange rounded-btn h-8 shrink-0">
                      <button onClick={() => decrement(item.id)} aria-label="Decrease quantity"
                        className="w-7 h-8 flex items-center justify-center text-white hover:bg-orangeDark rounded-l-btn transition-colors">
                        <Minus size={13} strokeWidth={3} />
                      </button>
                      <span className="font-inter font-bold text-white text-sm w-6 text-center">{item.qty}</span>
                      <button onClick={() => increment(item.id)} aria-label="Increase quantity"
                        className="w-7 h-8 flex items-center justify-center text-white hover:bg-orangeDark rounded-r-btn transition-colors">
                        <Plus size={13} strokeWidth={3} />
                      </button>
                    </div>
                    <button onClick={() => removeLine(item.id)} aria-label="Remove item"
                      className="text-muted hover:text-error transition-colors shrink-0">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="bg-cardSurface rounded-card border border-border overflow-hidden">
                <div className="px-4 py-3 border-b border-border">
                  <h3 className="font-inter font-bold text-ink text-sm">Bill details</h3>
                </div>
                <div className="px-4 py-3 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="font-jakarta text-textSecondary">Item total (MRP)</span>
                    <span className="font-inter text-ink">₹{mrpTotal.toFixed(0)}</span>
                  </div>
                  {savings > 0 && (
                    <div className="flex justify-between">
                      <span className="font-jakarta text-textSecondary">Item discount</span>
                      <span className="font-inter text-success font-semibold">−₹{savings.toFixed(0)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="font-jakarta text-textSecondary">
                      Delivery charge
                      {deliveryFee === 0 && <span className="ml-1 line-through text-muted text-xs">₹{DELIVERY_FEE}</span>}
                    </span>
                    <span className={`font-inter font-semibold ${deliveryFee === 0 ? 'text-success' : 'text-ink'}`}>
                      {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-jakarta text-textSecondary">Handling charge</span>
                    <span className="font-inter text-ink">₹{HANDLING_CHARGE}</span>
                  </div>
                </div>
                <div className="px-4 py-3 border-t border-border flex justify-between">
                  <span className="font-inter font-bold text-ink">Grand total</span>
                  <span className="font-inter font-bold text-ink">₹{grandTotal.toFixed(0)}</span>
                </div>
              </div>

              {subtotal < FREE_DELIVERY && (
                <p className="text-center font-jakarta text-xs text-textSecondary">
                  Add ₹{(FREE_DELIVERY - subtotal).toFixed(0)} more for free delivery
                </p>
              )}

              <div className="bg-cardSurface rounded-card border border-border px-4 py-3">
                <p className="font-inter font-bold text-ink text-sm mb-1">Cancellation Policy</p>
                <p className="font-jakarta text-xs text-muted leading-relaxed">
                  Orders cannot be cancelled once packed for delivery. In case of unexpected delays,
                  a refund will be provided, if applicable.
                </p>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-muted">
                <ShieldCheck size={14} />
                <span className="font-jakarta text-xs">Safe & secure payments</span>
              </div>
            </div>

            {/* Sticky checkout bar */}
            <div className="shrink-0 border-t border-border bg-white p-4">
              <button
                onClick={openCheckout}
                className="w-full h-[52px] bg-primaryOrange hover:bg-orangeDark text-white rounded-btn shadow-cta flex items-center justify-between px-5 transition-colors"
              >
                <span className="flex flex-col items-start leading-none gap-0.5">
                  <span className="font-inter font-extrabold text-base">₹{grandTotal.toFixed(0)}</span>
                  <span className="font-jakarta text-2xs text-white/80">TOTAL</span>
                </span>
                <span className="flex items-center gap-1 font-inter font-bold text-sm">
                  Proceed to Checkout <ChevronRight size={18} />
                </span>
              </button>
            </div>
          </>
        )}
      </aside>

      {/* Mobile login modal */}
      {showAuth && !locOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => !placing && setShowAuth(false)} />

          <div role="dialog" aria-label={step === 'payment' ? 'Select payment' : 'Log in'} className="relative w-full max-w-xl max-h-[calc(100dvh-2rem)] bg-white rounded-2xl shadow-2xl overflow-y-auto animate-fade-in">
            <div className="px-5 sm:px-10 pt-4 pb-5">
              <div className="relative flex flex-col items-center text-center">
                <button
                  onClick={() => { if (step === 'otp') setStep('input'); else setShowAuth(false) }}
                  aria-label="Back"
                  disabled={placing}
                  className="absolute left-0 top-3.5 w-9 h-9 flex items-center justify-center rounded-full hover:bg-inputFill transition-colors"
                >
                  <ArrowLeft size={22} className="text-ink" />
                </button>
                <div className="w-16 h-16 rounded-2xl bg-primaryOrange flex items-center justify-center shadow-cta mb-4">
                  <ShoppingBag size={30} className="text-white" />
                </div>
                <span className="font-inter font-black text-2xl tracking-tight">
                  <span className="text-primaryOrange">Jhat</span>
                  <span className="text-deepTeal">pats</span>
                </span>

                {step === 'payment' ? (
                  <h3 className="font-inter font-extrabold text-ink text-2xl mt-4">Select Payment</h3>
                ) : step === 'input' ? (
                  <>
                    <h3 className="font-inter font-extrabold text-ink text-2xl mt-4">Groceries in 10 minutes</h3>
                    <p className="font-jakarta text-textSecondary text-base mt-1.5">Log in or Sign up</p>
                  </>
                ) : (
                  <>
                    <h3 className="font-inter font-extrabold text-ink text-2xl mt-4">Verify your number</h3>
                    <p className="font-jakarta text-textSecondary text-base mt-1.5">
                      OTP sent to +91 {phone}{' '}
                      <button onClick={() => setStep('input')} className="text-primaryOrange font-semibold hover:underline">
                        Change
                      </button>
                    </p>
                  </>
                )}
              </div>

              {/* Payment step */}
              {step === 'payment' ? (
                <>
                  <div className="mt-4 space-y-2">
                    {PAYMENT_OPTS.map(opt => (
                      <button key={opt.id} onClick={() => setPaymentMethod(opt.id)} disabled={placing}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-colors text-left ${
                          paymentMethod === opt.id ? 'border-primaryOrange bg-orangeTint' : 'border-border hover:border-primaryOrange/50'
                        }`}>
                        <span className="shrink-0">{opt.icon}</span>
                        <div className="flex-1">
                          <p className="font-inter font-semibold text-ink text-sm">{opt.label}</p>
                          <p className="font-jakarta text-xs text-textSecondary">{opt.sub}</p>
                        </div>
                        <div className={`w-4 h-4 rounded-full border-2 shrink-0 ${
                          paymentMethod === opt.id ? 'border-primaryOrange bg-primaryOrange' : 'border-border'
                        }`} />
                      </button>
                    ))}
                  </div>
                  <div className="mt-4 flex items-start gap-3 rounded-xl border border-border p-3">
                    <MapPin size={18} className="shrink-0 text-primaryOrange" />
                    <div className="flex-1 min-w-0">
                      <p className="font-inter font-semibold text-sm text-ink">Delivery address</p>
                      <p className="font-jakarta text-xs text-textSecondary mt-0.5 break-words">
                        {hasDeliveryLocation ? deliveryAddress || 'Selected location' : 'Select a location to continue'}
                      </p>
                    </div>
                    <button type="button" onClick={() => setLocOpen(true)} disabled={placing}
                      className="shrink-0 font-inter text-sm font-semibold text-primaryOrange hover:underline disabled:opacity-60">
                      {hasDeliveryLocation ? 'Change' : 'Select'}
                    </button>
                  </div>
                  {otpError && <p className="mt-2 text-sm text-red-500 text-center">{otpError}</p>}
                  <button onClick={placeOrder} disabled={placing || !hasDeliveryLocation}
                    className="mt-5 w-full h-14 rounded-btn font-inter font-bold text-base bg-primaryOrange text-white shadow-cta hover:bg-orangeDark transition-colors flex items-center justify-center gap-2 disabled:opacity-60">
                    {placing ? <><Loader2 size={18} className="animate-spin" /> Placing Order…</> : `Place Order · ₹${grandTotal.toFixed(0)}`}
                  </button>
                </>

              ) : step === 'input' ? (
                /* Mobile number input */
                <>
                  <div className="mt-6 flex items-center h-14 bg-white border border-border rounded-btn px-4 focus-within:border-primaryOrange focus-within:ring-2 focus-within:ring-primaryOrange/15 transition-all">
                    <span className="font-inter font-bold text-ink text-base">+91</span>
                    <span className="w-px h-6 bg-border mx-3.5" />
                    <input ref={phoneInputRef} value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleContinue() }}
                      inputMode="numeric" placeholder="Enter mobile number"
                      className="flex-1 min-w-0 bg-transparent font-jakarta text-base text-ink placeholder:text-muted outline-none border-none"
                    />
                  </div>

                  {otpError && <p className="mt-2 text-sm text-red-500 text-center">{otpError}</p>}

                  <button onClick={handleContinue}
                    disabled={otpSending || phone.length !== 10}
                    className={`mt-5 w-full h-14 rounded-btn font-inter font-bold text-base transition-colors ${
                      !otpSending && phone.length === 10
                        ? 'bg-primaryOrange text-white shadow-cta hover:bg-orangeDark'
                        : 'bg-muted text-white cursor-not-allowed'
                    }`}>
                    {otpSending ? 'Sending OTP…' : 'Continue'}
                  </button>
                </>

              ) : (
                /* OTP boxes */
                <>
                  {devOtp && (
                    <div className="mt-5 flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                      <span className="text-2xl">🔑</span>
                      <div>
                        <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Demo OTP</p>
                        <p className="font-inter font-black text-2xl tracking-widest text-amber-800">{devOtp}</p>
                      </div>
                    </div>
                  )}
                  <div className="mt-8 flex justify-between gap-2">
                    {otp.map((d, i) => (
                      <input
                        key={i}
                        ref={(el) => { otpRefs.current[i] = el }}
                        value={d}
                        onChange={(e) => setOtpDigit(i, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Backspace' && !otp[i] && i > 0) {
                            otpRefs.current[i - 1]?.focus()
                            setOtp((prev) => { const n = [...prev]; n[i - 1] = ''; return n })
                          } else if (e.key === 'Enter') {
                            handleVerify()
                          }
                        }}
                        onPaste={(e) => {
                          e.preventDefault()
                          const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6).split('')
                          if (!digits.length) return
                          const n = ['', '', '', '', '', '']
                          digits.forEach((dg, idx) => { n[idx] = dg })
                          setOtp(n)
                          otpRefs.current[Math.min(digits.length, 5)]?.focus()
                        }}
                        inputMode="numeric"
                        maxLength={1}
                        className="flex-1 min-w-0 h-14 text-center font-inter font-bold text-xl text-ink bg-white border border-border rounded-btn outline-none focus:border-primaryOrange focus:ring-2 focus:ring-primaryOrange/15 transition-all"
                      />
                    ))}
                  </div>

                  {otpError && <p className="mt-2 text-sm text-red-500 text-center">{otpError}</p>}

                  <button onClick={handleVerify}
                    disabled={otpValue.length !== 6 || otpSending}
                    className={`mt-5 w-full h-14 rounded-btn font-inter font-bold text-base transition-colors ${
                      otpValue.length === 6 && !otpSending
                        ? 'bg-primaryOrange text-white shadow-cta hover:bg-orangeDark'
                        : 'bg-muted text-white cursor-not-allowed'
                    }`}>
                    {otpSending ? 'Verifying…' : 'Verify & Continue'}
                  </button>

                  <p className="mt-4 text-center font-jakarta text-sm text-textSecondary">
                    Didn&apos;t receive the code?{' '}
                    <button onClick={handleContinue} disabled={otpSending}
                      className="text-primaryOrange font-semibold hover:underline disabled:opacity-50">
                      Resend OTP
                    </button>
                  </p>
                </>
              )}
            </div>

            <div className="border-t border-border px-10 py-4 text-center">
              <p className="font-jakarta text-13 text-muted">
                By continuing, you agree to our{' '}
                <a href="/info/terms-of-service" target="_blank" className="text-textSecondary underline hover:text-primary">Terms of service</a> &{' '}
                <a href="/info/privacy-policy" target="_blank" className="text-textSecondary underline hover:text-primary">Privacy policy</a>
              </p>
            </div>
          </div>
        </div>
      )}
    </>
    </>
  )
}
