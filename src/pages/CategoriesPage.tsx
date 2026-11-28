import { ArrowRight } from 'lucide-react';
import { Link } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { SmartImage } from '../components/SmartImage';

export function CategoriesPage() {
  const { categories, language } = useStore();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="max-w-2xl mb-10">
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">All Shopping Categories</h1>
        <p className="mt-2 text-sm text-slate-600">
          Explore 12 carefully organized departments spanning electronics, fashion, kitchenware,
          personal care, sports, books, and home tools.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            to={`/shop?category=${cat.slug}`}
            className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-blue-600 hover:shadow-md transition-all"
          >
            <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
              <SmartImage
                src={cat.imageUrl}
                alt={cat.name}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900 group-hover:text-blue-700">
                    {language === 'hi' && cat.nameHi ? cat.nameHi : cat.name}
                  </h2>
                  <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
                    {cat.productCount} items
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{cat.description}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                <span>Browse Department</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
