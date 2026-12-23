import { useNavigate } from 'react-router-dom'

const HomePage = () => {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-gray-50">
      <section className="bg-white border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 py-20 md:py-32 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 text-purple-600 font-medium text-sm mb-6 border border-blue-100">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-purple-600"></span>
            </span>
            Розумний 3D-друк з AI-асистентом
          </div>
          
          <h1 className="text-5xl md:text-6xl font-extrabold text-gray-900 tracking-tight mb-6 max-w-4xl">
            Втілюй свої ідеї в реальність <br className="hidden md:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600">
              швидко та якісно
            </span>
          </h1>
          
          <p className="text-lg md:text-xl text-gray-500 mb-10 max-w-2xl">
            Завантажуй власні моделі для миттєвого розрахунку вартості за допомогою штучного інтелекту, або обирай готові рішення з нашого каталогу.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
            <button
              onClick={() => navigate('/custom-order')}
              className="px-8 py-4 bg-purple-600 text-white rounded-xl font-bold text-lg hover:text-gray-600 transition-all shadow-lg shadow-blue-200 flex items-center justify-center gap-2"
            >
              <span></span> Свій файл на друк
            </button>
            <button
              onClick={() => navigate('/catalog')}
              className="px-8 py-4 bg-white text-gray-800 border-2 border-gray-200 rounded-xl font-bold text-lg hover:border-gray-300 hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
            >
              <span></span> Перейти в каталог
            </button>
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">Як працює замовлення?</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden group hover:shadow-md transition-shadow">
              <h3 className="text-xl font-bold text-gray-800 mb-2 relative z-10">1. Завантаження</h3>
              <p className="text-gray-500 relative z-10">
                Завантажте ваш STL або 3MF файл. Ми підтримуємо моделі високої деталізації.
              </p>
              <div className="absolute -right-10 -bottom-10 text-9xl opacity-5 group-hover:scale-110 transition-transform duration-500">1</div>
            </div>

            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden group hover:shadow-md transition-shadow">
              <h3 className="text-xl font-bold text-gray-800 mb-2 relative z-10">2. AI-Аналіз</h3>
              <p className="text-gray-500 relative z-10">
                Наша система автоматично перевірить модель, розрахує час, вагу та вартість друку.
              </p>
              <div className="absolute -right-10 -bottom-10 text-9xl opacity-5 group-hover:scale-110 transition-transform duration-500">2</div>
            </div>

            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden group hover:shadow-md transition-shadow">
              <h3 className="text-xl font-bold text-gray-800 mb-2 relative z-10">3. Друк та Доставка</h3>
              <p className="text-gray-500 relative z-10">
                Оберіть матеріал та колір. Ми надрукуємо деталь і відправимо її вам якнайшвидше.
              </p>
              <div className="absolute -right-10 -bottom-10 text-9xl opacity-5 group-hover:scale-110 transition-transform duration-500">3</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

export default HomePage