import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { UtensilsCrossed, MapPin, MapPinOff, Search, ShoppingCart, ShoppingBag, ChevronDown, User, X, LogOut } from 'lucide-react'
import api from '@/lib/api'
import { useCartStore } from '@/store/cartStore'
import { useCartUi } from '@/store/cartUiStore'
import { useLoginUi } from '@/store/loginUiStore'
import { useAuthStore } from '@/store/authStore'
import { useLocationStore, getLocation } from '@/store/locationStore'
import { useIsUnavailable } from '@/store/storefrontStore'
import LocationModal from '@/components/location/LocationModal'
import FestivalStrip from '@/features/festival/FestivalStrip'
import { useFestivalTheme } from '@/features/festival/useFestivalTheme'


export default function Navbar() {
  const navigate  = useNavigate()
  const location  = useLocation()
  const [foodOn, setFoodOn] = useState(false)
  const count     = useCartStore((s) => s.count())
  const subtotal  = useCartStore((s) => s.subtotal())
  const openCart  = useCartUi((s) => s.open)
  const user      = useAuthStore((s) => s.user)
  const logout    = useAuthStore((s) => s.logout)
  const openLogin = useLoginUi((s) => s.open)
  const locationState = useLocationStore()
  const loc           = getLocation(locationState)
  const unavailable   = useIsUnavailable()
  const [locOpen, setLocOpen]     = useState(false)
  useEffect(() => {
    api.get('/food/status', { params: { lat: loc.lat, lng: loc.lng } })
      .then(r => setFoodOn(!!r.data?.enabled)).catch(() => setFoodOn(false))
  }, [loc.lat, loc.lng])
  const [q, setQ]                 = useState('')
  const [focused, setFocused]     = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const inputRef  = useRef<HTMLInputElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)
  const festival  = useFestivalTheme()

  // Close the profile menu on a tap anywhere outside it, or on Escape.
  // `pointerdown` covers both mouse and touch, and fires before any click
  // handler inside the menu, so picking an item still works.
  useEffect(() => {
    if (!profileOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!profileRef.current?.contains(e.target as Node)) setProfileOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setProfileOpen(false) }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [profileOpen])

  // A menu left open across a page change looks stuck.
  useEffect(() => { setProfileOpen(false) }, [location.pathname])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`)
  }

  useEffect(() => {
    if (!location.pathname.includes('search')) setQ('')
  }, [location.pathname])

  // Live search: show results while typing (debounced) instead of needing Enter.
  useEffect(() => {
    const term = q.trim()
    if (!focused || term.length < 2) return
    if (new URLSearchParams(location.search).get('q') === term && location.pathname.includes('search')) return
    const t = setTimeout(() => {
      navigate(`/search?q=${encodeURIComponent(term)}`, { replace: location.pathname.includes('search') })
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, focused])

  // First visit without a location: offer the picker once per browser session.
  // It's optional — close it and browse; the address is asked for at checkout.
  useEffect(() => {
    if (locationState.current) return
    try {
      if (sessionStorage.getItem('qk-loc-prompted')) return
      sessionStorage.setItem('qk-loc-prompted', '1')
    } catch { /* storage blocked — still prompt */ }
    setLocOpen(true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
    <LocationModal open={locOpen} onClose={() => setLocOpen(false)} />
    <header className="sticky top-0 z-50 bg-white">
      <FestivalStrip />

      {/* ── Main navbar ── */}
      <div className="bg-white border-b border-border">
        <div className="px-4 sm:px-6 lg:px-8 py-2.5 lg:py-0 lg:h-20 flex flex-wrap lg:flex-nowrap items-center gap-x-3 gap-y-2.5 lg:gap-6">

          {/* Logo */}
          <Link to="/home" className="order-1 shrink-0 leading-none">
            <span className="font-inter font-black text-2xl sm:text-3xl tracking-tight">
              <span className="text-primaryOrange">Jhat</span>
              <span className="text-deepTeal">pats</span>
            </span>
          </Link>

          {foodOn && (
            <Link to="/food" className="order-1 flex items-center gap-1 text-sm font-semibold text-ink hover:text-primaryOrange">
              <UtensilsCrossed size={16} /><span className="hidden sm:inline">Food</span>
            </Link>
          )}

          {/* Separator */}
          <div className="order-2 h-9 w-px bg-border shrink-0 hidden lg:block" />

          {/* Location — fills the row-1 gap on mobile, fixed width on desktop */}
          <button
            onClick={() => setLocOpen(true)}
            className="order-3 flex flex-1 min-w-0 lg:flex-none lg:min-w-[170px] items-center gap-2 lg:gap-2.5 group hover:bg-inputFill rounded-xl px-2 py-1.5 lg:-mx-2 transition-colors"
          >
            <div className={`w-8 h-8 lg:w-9 lg:h-9 rounded-btn flex items-center justify-center shrink-0 ${unavailable ? 'bg-errorBg' : 'bg-orangeTint'}`}>
              {unavailable ? (
                <MapPinOff size={17} className="text-error" />
              ) : (
                <>
                  <MapPin size={16} className="text-primaryOrange lg:hidden" />
                  <MapPin size={17} className="text-primaryOrange hidden lg:block" />
                </>
              )}
            </div>
            {/* Desktop: two-line "Deliver to" block — or, when no store covers the
                location, "Currently unavailable" in place of the address */}
            <div className="hidden lg:block text-left">
              <p className={`font-jakarta text-xs leading-none ${unavailable ? 'text-error font-semibold' : 'text-muted'}`}>
                {unavailable ? 'Currently unavailable' : 'Deliver to'}
              </p>
              <p className="font-inter font-bold text-ink text-sm leading-snug flex items-center gap-1 mt-0.5 max-w-[200px] truncate">
                <span className="truncate">{unavailable ? 'Delivery not available at your location' : loc.area.split(',')[0]}</span>
                <ChevronDown size={12} className="text-muted mt-px shrink-0" />
              </p>
              {!unavailable && loc.pincode && (
                <p className="font-jakarta text-xs text-muted leading-none mt-0.5">
                  {loc.pincode}
                </p>
              )}
            </div>
            {/* Mobile: single-line area label */}
            <span className="lg:hidden flex items-center gap-0.5 min-w-0">
              <span className={`font-inter font-bold text-sm truncate ${unavailable ? 'text-error' : 'text-ink'}`}>
                {unavailable ? 'Currently unavailable' : loc.area.split(',')[0]}
              </span>
              <ChevronDown size={12} className="text-muted shrink-0" />
            </span>
          </button>

          {/* Separator */}
          <div className="order-4 h-9 w-px bg-border shrink-0 hidden lg:block" />

          {/* Search — own full-width row on mobile, inline on desktop */}
          <form onSubmit={handleSearch} className="order-5 w-full lg:w-auto lg:flex-1 min-w-0">
            <div
              className={`flex items-center gap-3 h-11 rounded-card px-4 transition-all duration-150 border-2 ${
                focused
                  ? 'bg-cardSurface border-primaryOrange shadow-search-focus'
                  : 'bg-inputFill border-transparent'
              }`}
            >
              <Search size={18} className="text-muted shrink-0" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder={festival?.searchPlaceholder ?? 'Search "milk", "eggs", "atta", "chips"...'}
                className="flex-1 min-w-0 bg-transparent font-jakarta text-sm text-ink placeholder:text-muted outline-none border-none"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => { setQ(''); inputRef.current?.focus() }}
                  className="shrink-0 p-0.5 rounded-full hover:bg-border transition-colors"
                >
                  <X size={14} className="text-muted" />
                </button>
              )}
            </div>
          </form>

          {/* Actions */}
          <div className="order-4 lg:order-6 flex items-center gap-2.5 sm:gap-3 shrink-0">

            {/* Login / Profile */}
            {user ? (
              <div className="relative" ref={profileRef}>
                <button
                  onClick={() => setProfileOpen(p => !p)}
                  className="flex items-center gap-2 h-10 px-2.5 lg:px-4 rounded-btn border border-border font-inter font-semibold text-sm text-ink hover:border-primaryOrange transition-all"
                >
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-primaryOrange to-deepTeal flex items-center justify-center text-white text-xs font-bold shrink-0">
                    {user.name?.[0]?.toUpperCase() ?? 'U'}
                  </div>
                  <span className="hidden lg:block max-w-[100px] truncate">{user.name}</span>
                  <ChevronDown size={12} className="hidden lg:block text-muted" />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 top-12 bg-white rounded-xl border border-border shadow-card w-48 py-1 z-50">
                    <div className="px-4 py-2 border-b border-border">
                      <p className="font-inter font-semibold text-sm text-ink truncate">{user.name}</p>
                      <p className="font-jakarta text-xs text-muted">{user.phone || user.mobile || user.email || ''}</p>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setProfileOpen(false)}
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-jakarta text-ink hover:bg-inputFill transition-colors"
                    >
                      <User size={14} /> My Profile
                    </Link>
                    <Link
                      to="/orders"
                      onClick={() => setProfileOpen(false)}
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-jakarta text-ink hover:bg-inputFill transition-colors"
                    >
                      <ShoppingBag size={14} /> My Orders
                    </Link>
                    <button
                      onClick={() => { logout(); setProfileOpen(false) }}
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-jakarta text-red-500 hover:bg-red-50 transition-colors"
                    >
                      <LogOut size={14} /> Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openLogin()}
                className="flex items-center gap-2 h-10 px-3 lg:px-5 rounded-btn border border-border font-inter font-semibold text-sm text-textSecondary hover:border-primaryOrange hover:text-primaryOrange transition-all whitespace-nowrap"
              >
                <User size={16} className="shrink-0" />
                <span className="hidden sm:inline">Login</span>
              </button>
            )}

            {/* Cart */}
            <button
              type="button"
              onClick={openCart}
              aria-label="Open cart"
              className="flex items-center gap-2 sm:gap-2.5 h-10 px-3.5 sm:px-5 bg-primaryOrange hover:bg-orangeDark text-white rounded-btn font-inter font-bold text-sm shadow-cta transition-colors whitespace-nowrap"
            >
              <div className="relative">
                <ShoppingCart size={18} />
                {count > 0 && (
                  <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] bg-accentYellow text-ink rounded-full text-2xs font-inter font-black flex items-center justify-center px-0.5 leading-none">
                    {count}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline">
                {count > 0 ? `₹${subtotal.toFixed(0)}` : 'My Cart'}
              </span>
            </button>
          </div>
        </div>
      </div>

    </header>
    </>
  )
}
