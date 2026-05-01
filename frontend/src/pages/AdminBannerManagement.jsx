import React, { useState, useEffect } from "react";
import AdminLayout from "../components/AdminLayout";
import axios from "axios";
import { API_URL } from "../config/api";
import { 
  Image as ImageIcon, 
  Plus, 
  Trash2, 
  Upload, 
  X, 
  Palette,
  Layout,
  MousePointerClick,
  Eye,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Edit2,
  Loader2,
  Check
} from "lucide-react";
import { toast } from "react-toastify";

const AdminBannerManagement = () => {
  const [banners, setBanners] = useState([]);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("content");

  // Form State
  const [formData, setFormData] = useState({
    title: "New Promotional Offer",
    titleColor: "#FFFFFF",
    desc: "Experience the next level of trading with our premium tools and real-time insights.",
    descColor: "#CBD5E1",
    badgeText: "Limited Time",
    badgeBgColor: "rgba(59, 130, 246, 0.2)",
    badgeTextColor: "#3B82F6",
    buttonText: "Get Started",
    buttonLink: "/trading",
    buttonBgColor: "#3B82F6",
    buttonTextColor: "#FFFFFF",
    overlayColor: "#000000",
    overlayOpacity: 0.4,
    alignment: "left",
    active: true
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  const BASE_URL = API_URL.replace(/\/api$/, "");

  useEffect(() => {
    fetchBanners();
  }, []);

  const fetchBanners = async () => {
    try {
      const res = await axios.get(`${API_URL}/banners/getall`);
      setBanners(res.data.data || []);
    } catch (err) {
      toast.error("Failed to load banners");
    }
  };

  const openCreator = () => {
    setEditingId(null);
    setFormData({
      title: "New Promotional Offer",
      titleColor: "#FFFFFF",
      desc: "Experience the next level of trading with our premium tools and real-time insights.",
      descColor: "#CBD5E1",
      badgeText: "Limited Time",
      badgeBgColor: "rgba(59, 130, 246, 0.2)",
      badgeTextColor: "#3B82F6",
      buttonText: "Get Started",
      buttonLink: "/trading",
      buttonBgColor: "#3B82F6",
      buttonTextColor: "#FFFFFF",
      overlayColor: "#000000",
      overlayOpacity: 0.4,
      alignment: "left",
      active: true
    });
    setImageFile(null);
    setImagePreview(null);
    setIsEditorOpen(true);
  };

  const openEditor = (banner) => {
    setEditingId(banner._id);
    setFormData({ ...banner });
    setImagePreview(`${BASE_URL}/uploads/banners/${banner.image}`);
    setImageFile(null);
    setIsEditorOpen(true);
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async () => {
    if (!formData.title || (!imagePreview && !imageFile)) {
      toast.warning("Title and Image are mandatory");
      return;
    }

    setLoading(true);
    const data = new FormData();
    Object.keys(formData).forEach(key => {
      data.append(key, formData[key]);
    });
    if (imageFile) {
      data.append("image", imageFile);
    }

    try {
      if (editingId) {
        await axios.put(`${API_URL}/banners/update/${editingId}`, data);
        toast.success("Banner updated successfully");
      } else {
        await axios.post(`${API_URL}/banners/create`, data);
        toast.success("New banner deployed");
      }
      setIsEditorOpen(false);
      fetchBanners();
    } catch (err) {
      toast.error(err.response?.data?.message || "Operation failed");
    } finally {
      setLoading(false);
    }
  };

  const deleteBanner = async (id) => {
    if (!window.confirm("Remove this asset forever?")) return;
    try {
      await axios.delete(`${API_URL}/banners/delete/${id}`);
      toast.info("Banner removed");
      fetchBanners();
    } catch (err) {
      toast.error("Cleanup failed");
    }
  };

  // Preview Component
  const HeroPreview = () => (
    <div className="w-full aspect-[16/7] rounded-2xl overflow-hidden relative shadow-2xl border border-slate-700 bg-slate-800">
      {/* Background Image/Placeholder */}
      {imagePreview ? (
        <img src={imagePreview} className="w-full h-full object-cover" alt="Hero Preview" />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center">
            <ImageIcon size={48} className="text-slate-600 opacity-20" />
        </div>
      )}
      
      {/* Dynamic Overlay */}
      <div 
        className="absolute inset-0 transition-all duration-500" 
        style={{ 
            backgroundColor: formData.overlayColor, 
            opacity: formData.overlayOpacity 
        }} 
      />

      {/* Content Layer */}
      <div className={`absolute inset-0 p-8 flex flex-col justify-center z-10 ${
        formData.alignment === "center" ? "items-center text-center" : 
        formData.alignment === "right" ? "items-end text-right" : "items-start text-left"
      }`}>
        <span 
          className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest mb-4 shadow-sm"
          style={{ backgroundColor: formData.badgeBgColor, color: formData.badgeTextColor }}
        >
          {formData.badgeText}
        </span>
        <h1 
          className="text-2xl md:text-3xl font-black mb-3 leading-tight max-w-xl transition-all duration-300"
          style={{ color: formData.titleColor }}
        >
          {formData.title}
        </h1>
        <p 
          className="text-xs md:text-sm font-medium leading-relaxed max-w-md transition-all duration-300 mb-6"
          style={{ color: formData.descColor }}
        >
          {formData.desc}
        </p>

        {formData.buttonText && (
          <button 
            className="px-6 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-widest shadow-lg transition-transform active:scale-95"
            style={{ backgroundColor: formData.buttonBgColor, color: formData.buttonTextColor }}
          >
            {formData.buttonText}
          </button>
        )}
      </div>

      <div className="absolute top-4 left-4 bg-slate-900/40 backdrop-blur px-2 py-1 rounded-md text-[8px] font-bold text-white/60 tracking-tighter border border-white/5 uppercase">
        Live Interactive Preview
      </div>
    </div>
  );

  return (
    <AdminLayout title="Hero Customizer" subtitle="Design and deploy high-impact banners for the client dashboard">
      <div className="space-y-6">
        {/* Header Stats */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row justify-between items-center gap-4 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center border border-blue-100">
              <Layout size={24} />
            </div>
            <div>
              <h3 className="text-slate-900 font-semibold text-lg">Marketing Stack</h3>
              <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">{banners.length} Production Assets</p>
            </div>
          </div>
          <button 
            onClick={openCreator}
            className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-xl font-bold text-sm transition-all shadow-lg active:scale-95"
          >
            <Plus size={18} /> Deploy New Hero
          </button>
        </div>

        {/* Banner Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {banners.map((banner) => (
            <div key={banner._id} className="group bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-blue-500 hover:shadow-xl transition-all duration-300 relative">
              <div className="aspect-[16/9] relative overflow-hidden bg-slate-100">
                <img src={`${BASE_URL}/uploads/banners/${banner.image}`} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" alt={banner.title} />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4 gap-2">
                   <button onClick={() => openEditor(banner)} className="flex-1 bg-white text-slate-900 py-2 rounded-lg text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-blue-500 hover:text-white transition-colors">
                     <Edit2 size={14} /> Edit Styles
                   </button>
                   <button onClick={() => deleteBanner(banner._id)} className="w-10 h-10 bg-red-600 text-white rounded-lg flex items-center justify-center hover:bg-red-700">
                     <Trash2 size={16} />
                   </button>
                </div>
              </div>
              <div className="p-4">
                <h4 className="text-slate-900 font-bold text-sm truncate mb-1">{banner.title}</h4>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Type: {banner.alignment} Align</span>
                  <div className={`w-1.5 h-1.5 rounded-full ${banner.active ? 'bg-green-500' : 'bg-slate-300'}`} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Hero Editor Modal */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-6xl max-h-[90vh] rounded-3xl overflow-hidden shadow-2xl flex flex-col lg:flex-row animate-in zoom-in-95 duration-300">
            {/* Left: Controls */}
            <div className="lg:w-1/2 flex flex-col border-r border-slate-100 h-full overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Palette className="text-blue-600" size={24} />
                  <h2 className="text-xl font-semibold text-slate-900 tracking-tight">Hero Customizer</h2>
                </div>
                <button onClick={() => setIsEditorOpen(false)} className="p-2 hover:bg-slate-50 text-slate-400 rounded-full"><X size={20}/></button>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-slate-100">
                {["content", "style", "cta"].map(tab => (
                   <button 
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 py-4 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all ${
                      activeTab === tab ? "border-blue-600 text-blue-600" : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    {tab} Area
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-6 scrollbar-thin">
                {activeTab === "content" && (
                  <div className="space-y-6 animate-in fade-in duration-300">
                    <div className="space-y-2 relative">
                       <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Main Headline</label>
                       <input 
                        type="text" 
                        value={formData.title} 
                        onChange={(e) => setFormData({...formData, title: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all"
                       />
                       <input type="color" value={formData.titleColor} onChange={(e) => setFormData({...formData, titleColor: e.target.value})} className="absolute right-3 bottom-3 w-6 h-6 rounded cursor-pointer border-none bg-transparent" title="Head Color" />
                    </div>

                    <div className="space-y-2">
                       <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Description Copy</label>
                       <textarea 
                        value={formData.desc} 
                        rows={3}
                        onChange={(e) => setFormData({...formData, desc: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all"
                       />
                    </div>

                    <div className="space-y-2">
                       <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Creative Background Assets</label>
                       <div className="border-2 border-dashed border-slate-200 p-6 rounded-2xl flex flex-col items-center justify-center hover:border-blue-400 transition-colors bg-slate-50 relative group">
                          <input type="file" onChange={handleImageChange} className="absolute inset-0 opacity-0 cursor-pointer" />
                          <Upload className="text-slate-400 mb-2 group-hover:text-blue-500" size={32} />
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Click or drag image (16:7 recommended)</p>
                       </div>
                    </div>
                  </div>
                )}

                {activeTab === "style" && (
                  <div className="space-y-6 animate-in fade-in duration-300">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Text Alignment</label>
                        <div className="flex gap-2">
                          {[
                            { id: 'left', icon: AlignLeft },
                            { id: 'center', icon: AlignCenter },
                            { id: 'right', icon: AlignRight }
                          ].map(align => (
                            <button 
                              key={align.id}
                              onClick={() => setFormData({...formData, alignment: align.id})}
                              className={`flex-1 p-3 rounded-xl border flex justify-center transition-all ${
                                formData.alignment === align.id ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-400 border-slate-200 hover:border-slate-400"
                              }`}
                            >
                              <align.icon size={18} />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Overlay Control</label>
                        <div className="flex items-center gap-3">
                          <input type="color" value={formData.overlayColor} onChange={(e) => setFormData({...formData, overlayColor: e.target.value})} className="w-10 h-10 rounded-lg cursor-pointer border-none bg-white p-1" />
                          <input 
                            type="range" min="0" max="1" step="0.1" value={formData.overlayOpacity} 
                            onChange={(e) => setFormData({...formData, overlayOpacity: parseFloat(e.target.value)})}
                            className="flex-1 accent-blue-600"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-4">
                       <div className="flex justify-between items-center">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Marketing Badge Tag</label>
                          <input type="color" value={formData.badgeBgColor} onChange={(e) => setFormData({...formData, badgeBgColor: e.target.value})} className="w-6 h-6 rounded cursor-pointer border-none" />
                       </div>
                       <input 
                        type="text" 
                        value={formData.badgeText} 
                        onChange={(e) => setFormData({...formData, badgeText: e.target.value})}
                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-black uppercase tracking-widest focus:border-blue-500 outline-none"
                       />
                    </div>
                  </div>
                )}

                {activeTab === "cta" && (
                  <div className="space-y-6 animate-in fade-in duration-300">
                    <div className="space-y-2">
                       <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Button Label (CTA)</label>
                       <input 
                        type="text" 
                        value={formData.buttonText} 
                        placeholder="e.g. Join the Movement"
                        onChange={(e) => setFormData({...formData, buttonText: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:border-blue-500 outline-none"
                       />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Target Destination</label>
                       <input 
                        type="text" 
                        value={formData.buttonLink} 
                        placeholder="e.g. /register"
                        onChange={(e) => setFormData({...formData, buttonLink: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium focus:border-blue-500 outline-none"
                       />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">BTN Context</label>
                        <div className="flex gap-2">
                          <div className="flex items-center gap-2 flex-1 p-2 bg-white rounded-lg border border-slate-200">
                             <input type="color" value={formData.buttonBgColor} onChange={(e) => setFormData({...formData, buttonBgColor: e.target.value})} className="w-6 h-6 rounded cursor-pointer border-none" />
                             <span className="text-[9px] font-bold text-slate-400">BG</span>
                          </div>
                          <div className="flex items-center gap-2 flex-1 p-2 bg-white rounded-lg border border-slate-200">
                             <input type="color" value={formData.buttonTextColor} onChange={(e) => setFormData({...formData, buttonTextColor: e.target.value})} className="w-6 h-6 rounded cursor-pointer border-none" />
                             <span className="text-[9px] font-bold text-slate-400">Txt</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-8 bg-slate-50 border-t border-slate-100 flex gap-4">
                 <button onClick={() => setIsEditorOpen(false)} className="flex-1 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-slate-100 transition-all">Cancel</button>
                 <button 
                  onClick={handleSubmit} 
                  disabled={loading}
                  className="flex-[2] py-4 bg-slate-900 hover:bg-blue-600 text-white rounded-2xl font-bold text-xs uppercase tracking-widest transition-all shadow-xl shadow-slate-200 disabled:opacity-50 flex items-center justify-center gap-2"
                 >
                    {loading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                    {editingId ? "Apply Configuration" : "Deploy Hero Asset"}
                 </button>
              </div>
            </div>

            {/* Right: Live Preview Panel */}
            <div className="lg:w-1/2 bg-slate-50 p-8 lg:p-12 flex flex-col items-center justify-center border-l border-slate-100">
               <div className="w-full max-w-xl">
                 <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2">
                       <Eye size={16} className="text-blue-500" />
                       <span className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-500">Live Production Preview</span>
                    </div>
                    <div className="flex gap-1.5">
                       <div className="w-2 h-2 rounded-full bg-slate-200" />
                       <div className="w-2 h-2 rounded-full bg-slate-200" />
                       <div className="w-2 h-2 rounded-full bg-slate-200" />
                    </div>
                 </div>
                 <HeroPreview />
                 <div className="mt-12 space-y-4 opacity-40">
                    <div className="h-4 bg-slate-200 rounded-lg w-full" />
                    <div className="h-4 bg-slate-200 rounded-lg w-3/4" />
                    <div className="h-32 bg-white rounded-2xl border border-slate-200 w-full" />
                 </div>
               </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminBannerManagement;
