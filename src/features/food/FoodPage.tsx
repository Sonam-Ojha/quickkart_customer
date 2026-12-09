import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Leaf, UtensilsCrossed } from 'lucide-react'
import api from '@/lib/api'
import { useLocationStore, getLocation } from '@/store/locationStore'

interface Restaurant {
  id: number; name: string; cuisines?: string; imageUrl?: string | null
  address?: string; isPureVeg?: boolean; prepTimeMins?: number
}

export default function FoodPage() {
  const loc = useLocationStore(getLocation)
  const [list, setList] = useState<Restaurant[] | null>(null)

  useEffect(() => {
    api.get('/food/restaurants', { params: { lat: loc.lat, lng: loc.lng } })
      .then(r => setList(r.data?.restaurants ?? []))
      .catch(() => setList([]))
  }, [loc.lat, loc.lng])

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="font-inter font-bold text-xl text-ink mb-4">Food near you</h1>
      {list === null && <p className="text-sm text-muted">Loading…</p>}
      {list?.length === 0 && (
        <div className="text-center py-16 text-muted">
          <UtensilsCrossed className="mx-auto mb-2" />
          Food delivery isn't available in your area yet.
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        {list?.map(r => (
          <Link key={r.id} to={`/food/${r.id}`} className="flex gap-3 p-3 rounded-2xl border border-border bg-white hover:shadow-md transition">
            {r.imageUrl
              ? <img src={r.imageUrl} alt={r.name} className="w-24 h-24 rounded-xl object-cover" />
              : <div className="w-24 h-24 rounded-xl bg-orange-50 flex items-center justify-center"><UtensilsCrossed /></div>}
            <div className="min-w-0">
              <p className="font-inter font-bold text-ink truncate">{r.name}</p>
              {r.cuisines && <p className="text-xs text-muted truncate">{r.cuisines}</p>}
              <div className="flex items-center gap-3 mt-2 text-xs text-muted">
                {r.prepTimeMins ? <span className="flex items-center gap-1"><Clock size={12} />{r.prepTimeMins} min</span> : null}
                {r.isPureVeg && <span className="flex items-center gap-1 text-green-600"><Leaf size={12} />Pure Veg</span>}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
