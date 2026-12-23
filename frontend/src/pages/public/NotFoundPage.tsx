import { useNavigate } from 'react-router-dom'

const NotFoundPage = () => {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-xl w-full text-center bg-white p-10 md:p-16 rounded-3xl shadow-sm border border-gray-100">
        <div className="text-8xl mb-6 animate-bounce">
          👾
        </div>
        
        {/* Градієнтний текст 404 */}
        <h1 className="text-7xl md:text-8xl font-extrabold mb-4 text-transparent bg-clip-text bg-gradient-to-r from--600 to-purple-600">
          404
        </h1>
        
        <h2 className="text-2xl font-bold text-gray-800 mb-4">
          Упс! Здається, цей шар не надрукувався
        </h2>
        
        <p className="text-gray-500 mb-10 text-lg">
          Ми перевірили всі координати, але сторінку, яку ви шукаєте, знайти не вдалося. Можливо, вона була видалена, або адреса введена з помилкою.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={() => navigate('/')}
            className="px-6 py-3 bg-purple-600 text-white rounded-xl font-bold hover:bg-purple-700 transition-all shadow-md shadow-purple-100 flex items-center justify-center gap-2"
          >
            На головну
          </button>
          <button
            onClick={() => navigate('/catalog')}
            className="px-6 py-3 bg-white text-gray-800 border-2 border-gray-200 rounded-xl font-bold hover:border-gray-300 hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
          >
            В каталог
          </button>
        </div>
      </div>
    </div>
  )
}

export default NotFoundPage