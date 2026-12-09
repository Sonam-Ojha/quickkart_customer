import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import api from '@/lib/api'

interface Item { id: number; name: string; description?: string; imageUrl?: string | null; price: number; mrp?: number | null; unit?: string; isVeg: boolean; isAvailable: boolean }
interface Section { id: number | null; name: string; items: Item[] }

export default function RestaurantMenuPage() {
  const { id } = useParams()
  const [data, setData] = useState<{ restaurant: { name: string; cuisines?: string }; sections: Section[] } | null>(null)
  const [err, setErr] = useState(false)

  useEffect(() => {
    api.get(`/food/restaurants/${id}`).then(r => setData(r.data)).catch(() => setErr(true))
  }, [id])

  if (err) return <p className="p-6 text-center text-muted">Restaurant not found.</p>
  if (!data) return <p className="p-6 text-sm text-muted">Loading…</p>

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <Link to="/food" className="flex items-center gap-1 text-sm text-muted mb-3"><ChevronLeft size={16} />All restaurants</Link>
      <h1 className="font-inter font-bold text-xl text-ink">{data.restaurant.name}</h1>
      {data.restaurant.cuisines && <p className="text-sm text-muted mb-2">{data.restaurant.cuisines}</p>}
      <p className="text-xs bg-orange-50 text-primaryOrange rounded-lg px-3 py-2 mb-4">
        Order food from the Jhatpats app. Menu is shown here for browsing.
      </p>
      {data.sections.map(s => (
        <section key={s.id ?? s.name} className="mb-6">
          <h2 className="font-inter font-bold text-ink mb-2">{s.name}</h2>
          <div className="space-y-3">
            {s.items.map(i => (
              <div key={i.id} className={`flex gap-3 p-3 rounded-xl border border-border bg-white ${i.isAvailable ? '' : 'opacity-50'}`}>
                {i.imageUrl && <img src={i.imageUrl} alt={i.name} className="w-20 h-20 rounded-lg object-cover" />}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-ink"><span className={i.isVeg ? 'text-green-600' : 'text-red-600'}>● </span>{i.name}</p>
                  {i.description && <p className="text-xs text-muted line-clamp-2">{i.description}</p>}
                  <p className="mt-1 font-bold text-ink">₹{i.price}{i.mrp && i.mrp > i.price && <span className="ml-2 text-xs font-normal text-muted line-through">₹{i.mrp}</span>}
                    {!i.isAvailable && <span className="ml-2 text-xs font-normal text-red-500">Unavailable</span>}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
