import { memo } from 'react'
import { Plus, Minus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useCartStore, isOutOfStock } from '@/store/cartStore'
import type { Product } from '@/types/product'
import ProductImage from './ProductImage'

interface Props {
  product: Product
}

const badgeConfig = {
  bestseller: { label: 'BEST SELLER', bg: 'bg-accentYellow text-ink'  },
  deal:       { label: 'DEAL',        bg: 'bg-accentCoral text-white' },
  fresh:      { label: 'FRESH',       bg: 'bg-success text-white'     },
  new:        { label: 'NEW',         bg: 'bg-deepTeal text-white'    },
}

export default memo(function ProductCard({ product }: Props) {
  const navigate  = useNavigate()
  // Select only this product's qty — prevents re-render when other products change
  const qty       = useCartStore((s) => s.items[product.id]?.qty ?? 0)
  const add       = useCartStore((s) => s.add)
  const increment = useCartStore((s) => s.increment)
  const decrement = useCartStore((s) => s.decrement)
  const soldOut = isOutOfStock(product)
  const disc    = product.originalPrice > product.price
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0
  return (
    <div className="h-full bg-cardSurface rounded-card border border-border/50 shadow-[0_1px_3px_rgba(0,0,0,0.05)] flex flex-col overflow-hidden">

      {/* Image */}
      <div className="relative w-full aspect-square overflow-hidden cursor-pointer">
        <ProductImage
          src={product.img}
          images={product.images}
          alt={product.name}
          category={product.category}
          className={`w-full h-full ${soldOut ? 'opacity-50' : ''}`}
          imgClassName="object-contain p-5 pb-0"
          emojiSize="text-5xl"
          onClick={() => navigate(`/product/${product.id}`)}
        />
        {soldOut ? (
          <span className="absolute top-2 left-2 text-2xs font-inter font-bold px-2 py-0.5 rounded-full bg-slate-600 text-white">
            OUT OF STOCK
          </span>
        ) : product.badge ? (
          <span className={`absolute top-2 left-2 text-2xs font-inter font-bold px-2 py-0.5 rounded-full ${badgeConfig[product.badge].bg}`}>
            {badgeConfig[product.badge].label}
          </span>
        ) : null}
        {!soldOut && disc > 0 && (
          <span className="absolute top-2 right-2 bg-success text-white text-2xs font-inter font-bold px-2 py-0.5 rounded-full">
            {disc}% off
          </span>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-col gap-1.5 p-2.5 sm:p-3 flex-1">

        {/* Weight */}
        <span className="text-muted text-2xs font-jakarta">{product.weight}</span>

        {/* Name */}
        <p
          className="font-jakarta text-textSecondary text-sm leading-snug line-clamp-2 flex-1 cursor-pointer hover:text-primaryOrange transition-colors"
          onClick={() => navigate(`/product/${product.id}`)}
        >
          {product.name}
        </p>

        {/* Price row + ADD button — wraps the button below the price on very narrow cards */}
        <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1.5 mt-0.5">
          <div className="flex flex-col">
            <span className="font-inter font-bold text-ink text-base leading-none">₹{product.price}</span>
            {disc > 0 && (
              <span className="font-inter text-2xs text-muted line-through leading-none mt-0.5">₹{product.originalPrice}</span>
            )}
          </div>

          {soldOut ? (
            <button
              disabled
              className="ml-auto h-9 px-3 bg-slate-100 border border-slate-200 text-slate-400 rounded-btn font-inter font-bold text-xs uppercase tracking-wide cursor-not-allowed shrink-0"
            >
              Notify
            </button>
          ) : qty === 0 ? (
            <button
              onClick={() => add(product)}
              className="ml-auto h-9 px-3 sm:px-4 bg-cardSurface border border-primaryOrange text-primaryOrange hover:bg-orangeTint rounded-btn font-inter font-bold text-xs uppercase tracking-wide transition-colors shrink-0"
            >
              ADD
            </button>
          ) : (
            <div className="ml-auto flex items-center bg-primaryOrange rounded-btn h-9 shrink-0">
              <button
                onClick={() => decrement(product.id)}
                className="w-7 sm:w-8 h-9 flex items-center justify-center text-white hover:bg-orangeDark rounded-l-btn transition-colors"
              >
                <Minus size={13} strokeWidth={3} />
              </button>
              <span className="font-inter font-bold text-white text-sm w-5 sm:w-6 text-center">{qty}</span>
              <button
                onClick={() => increment(product.id)}
                className="w-7 sm:w-8 h-9 flex items-center justify-center text-white hover:bg-orangeDark rounded-r-btn transition-colors"
              >
                <Plus size={13} strokeWidth={3} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
})
