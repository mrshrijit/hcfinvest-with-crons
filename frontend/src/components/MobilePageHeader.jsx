import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

const MobilePageHeader = ({ title }) => {
  const navigate = useNavigate()

  return (
    <div className="fixed top-0 left-0 w-full z-50 bg-white border-b border-gray-200 px-4 py-3 flex items-center shadow-sm">
      <button 
        onClick={() => navigate('/mobile')} 
        className="p-2 -ml-2 hover:bg-gray-100 rounded-lg transition-colors"
      >
        <ArrowLeft size={22} className="text-gray-700" />
      </button>
      <h1 className="ml-2 font-semibold text-lg text-gray-800">{title}</h1>
    </div>
  )
}

export default MobilePageHeader
