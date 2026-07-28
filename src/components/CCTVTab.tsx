import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  Video, 
  VideoOff, 
  Plus, 
  Settings, 
  Trash2, 
  Edit3, 
  Maximize2, 
  RefreshCw, 
  HelpCircle, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  Info, 
  ExternalLink, 
  Grid, 
  Monitor,
  X,
  Play,
  Volume2,
  VolumeX,
  Radio,
  Cpu,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { CCTVCamera } from '../types';
import { useAuth } from '../context/AuthContext';

// Standard public/sample video streams for demonstration / fallback testing
const DEFAULT_CAMERAS: CCTVCamera[] = [
  {
    id: 'default_cam_1',
    name: 'Dairy Milking Parlour',
    location: 'Dairy Section - Bay 1',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    streamType: 'mp4',
    status: 'online',
    ipAddress: '192.168.1.101',
    port: 554,
    notes: 'Primary milking parlour feed. RTSP Channel 101.'
  },
  {
    id: 'default_cam_2',
    name: 'Poultry Shed North',
    location: 'Poultry Division',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    streamType: 'mp4',
    status: 'online',
    ipAddress: '192.168.1.102',
    port: 554,
    notes: 'Monitors automated egg collection conveyer line.'
  },
  {
    id: 'default_cam_3',
    name: 'Main Gate & Weighbridge',
    location: 'Perimeter - Entrance',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    streamType: 'mp4',
    status: 'online',
    ipAddress: '192.168.1.103',
    port: 554,
    notes: 'Vehicle entry log and security surveillance.'
  },
  {
    id: 'default_cam_4',
    name: 'Calf Rearing Barn',
    location: 'Livestock Nursery',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    streamType: 'mp4',
    status: 'online',
    ipAddress: '192.168.1.104',
    port: 554,
    notes: 'Calf health and automated milk feeding station.'
  }
];

export default function CCTVTab() {
  const { profile } = useAuth();
  const [cameras, setCameras] = useState<CCTVCamera[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'single'>('grid');
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);

  // Modals & Drawers
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCamera, setEditingCamera] = useState<CCTVCamera | null>(null);
  const [fullscreenCam, setFullscreenCam] = useState<CCTVCamera | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formStreamUrl, setFormStreamUrl] = useState('');
  const [formStreamType, setFormStreamType] = useState<'hls' | 'mjpeg' | 'embed' | 'mp4' | 'rtsp'>('mp4');
  const [formIpAddress, setFormIpAddress] = useState('');
  const [formPort, setFormPort] = useState<number>(554);
  const [formNotes, setFormNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Mute control states for video elements
  const [mutedCameras, setMutedCameras] = useState<Record<string, boolean>>({});

  const canManageCameras = profile?.role === 'System Admin' || profile?.role === 'Farm Manager' || profile?.role === 'Executive';

  // Real-time Firestore sync
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'cctv_cameras'), (snapshot) => {
      if (snapshot.empty) {
        // Seed initial default cameras if collection is empty
        setCameras(DEFAULT_CAMERAS);
      } else {
        const loaded = snapshot.docs.map(docSnap => ({
          id: docSnap.id,
          ...docSnap.data()
        } as CCTVCamera));
        setCameras(loaded);
      }
      setLoading(false);
    }, (err) => {
      console.warn("Firestore CCTV listener notice, using default cameras:", err);
      setCameras(DEFAULT_CAMERAS);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const openAddModal = () => {
    setEditingCamera(null);
    setFormName('');
    setFormLocation('Dairy Section');
    setFormStreamUrl('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4');
    setFormStreamType('mp4');
    setFormIpAddress('192.168.1.105');
    setFormPort(554);
    setFormNotes('');
    setShowAddModal(true);
  };

  const openEditModal = (cam: CCTVCamera) => {
    setEditingCamera(cam);
    setFormName(cam.name);
    setFormLocation(cam.location);
    setFormStreamUrl(cam.streamUrl);
    setFormStreamType(cam.streamType);
    setFormIpAddress(cam.ipAddress || '');
    setFormPort(cam.port || 554);
    setFormNotes(cam.notes || '');
    setShowAddModal(true);
  };

  const handleSaveCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formStreamUrl) return;

    setIsSubmitting(true);
    try {
      const camData = {
        name: formName.trim(),
        location: formLocation.trim() || 'General Farm Area',
        streamUrl: formStreamUrl.trim(),
        streamType: formStreamType,
        status: 'online',
        ipAddress: formIpAddress.trim() || undefined,
        port: Number(formPort) || 554,
        notes: formNotes.trim() || undefined,
        updatedAt: new Date().toISOString()
      };

      if (editingCamera) {
        // Check if editing a default camera
        if (editingCamera.id.startsWith('default_cam_')) {
          const newDocRef = doc(collection(db, 'cctv_cameras'));
          await setDoc(newDocRef, { ...camData, id: newDocRef.id, createdAt: serverTimestamp() });
        } else {
          await updateDoc(doc(db, 'cctv_cameras', editingCamera.id), camData);
        }
      } else {
        const newDocRef = doc(collection(db, 'cctv_cameras'));
        await setDoc(newDocRef, { ...camData, id: newDocRef.id, createdAt: serverTimestamp() });
      }

      setShowAddModal(false);
    } catch (err) {
      console.error("Save CCTV Camera error:", err);
      alert("Failed to save camera feed settings.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCamera = async (camId: string) => {
    if (!confirm("Are you sure you want to delete this camera feed?")) return;
    try {
      if (camId.startsWith('default_cam_')) {
        setCameras(prev => prev.filter(c => c.id !== camId));
      } else {
        await deleteDoc(doc(db, 'cctv_cameras', camId));
      }
    } catch (err) {
      console.error("Delete camera error:", err);
    }
  };

  const toggleMute = (camId: string) => {
    setMutedCameras(prev => ({ ...prev, [camId]: !prev[camId] }));
  };

  const activeCameras = cameras.length > 0 ? cameras : DEFAULT_CAMERAS;
  const displayedCameras = selectedCameraId 
    ? activeCameras.filter(c => c.id === selectedCameraId)
    : activeCameras;

  return (
    <div className="space-y-8 font-sans pb-12">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-green-950 text-white rounded-2xl shadow-md">
              <Camera size={24} />
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-gray-900 font-serif italic">Live CCTV & Surveillance Center</h2>
              <p className="text-xs font-semibold text-gray-500">Real-time IP camera feeds, stream integration, and perimeter oversight.</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Guide / How to connect button */}
          <button
            onClick={() => setShowGuideModal(true)}
            className="px-4 py-2.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 border border-blue-200"
          >
            <HelpCircle size={16} />
            Connection Guide & Setup
          </button>

          {/* Grid vs Focus Toggle */}
          <div className="flex bg-gray-100 p-1 rounded-2xl border border-gray-200">
            <button
              onClick={() => { setViewMode('grid'); setSelectedCameraId(null); }}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 ${
                viewMode === 'grid' && !selectedCameraId ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Grid size={14} /> Grid
            </button>
            <button
              onClick={() => { setViewMode('single'); if (activeCameras.length > 0) setSelectedCameraId(activeCameras[0].id); }}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 ${
                viewMode === 'single' || selectedCameraId ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Monitor size={14} /> Focus
            </button>
          </div>

          {/* Add Camera Button */}
          {canManageCameras && (
            <button
              onClick={openAddModal}
              className="px-4 py-2.5 bg-green-700 hover:bg-green-800 text-white rounded-2xl text-xs font-bold transition-all shadow-md flex items-center gap-2"
            >
              <Plus size={16} /> Add Camera Stream
            </button>
          )}
        </div>
      </div>

      {/* Camera Selection Bar if in Focus View */}
      {(viewMode === 'single' || selectedCameraId) && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setSelectedCameraId(null)}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all ${
              !selectedCameraId ? 'bg-green-950 text-white shadow-md' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            All Cameras ({activeCameras.length})
          </button>
          {activeCameras.map(cam => (
            <button
              key={cam.id}
              onClick={() => setSelectedCameraId(cam.id)}
              className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 ${
                selectedCameraId === cam.id ? 'bg-green-950 text-white shadow-md' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
              {cam.name}
            </button>
          ))}
        </div>
      )}

      {/* Camera Feeds Grid */}
      <div className={`grid gap-6 ${
        displayedCameras.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
      }`}>
        {displayedCameras.map((cam) => {
          const isMuted = mutedCameras[cam.id] ?? true;

          return (
            <div 
              key={cam.id} 
              className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex flex-col justify-between space-y-4 hover:shadow-md transition-all group"
            >
              {/* Card Header */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-gray-900 text-base">{cam.name}</h3>
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-md text-[10px] font-mono font-bold uppercase">
                      {cam.streamType}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">{cam.location} {cam.ipAddress ? `• ${cam.ipAddress}` : ''}</p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 bg-green-50 border border-green-200 text-green-700 rounded-xl">
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                    <span className="text-[10px] font-black uppercase tracking-widest">Live Feed</span>
                  </div>

                  {canManageCameras && (
                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => openEditModal(cam)}
                        title="Configure Camera"
                        className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-all"
                      >
                        <Settings size={16} />
                      </button>
                      <button
                        onClick={() => handleDeleteCamera(cam.id)}
                        title="Remove Stream"
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Video Player Box */}
              <div className="relative aspect-video bg-gray-950 rounded-2xl overflow-hidden group/player border border-gray-900 shadow-inner flex items-center justify-center">
                {cam.streamType === 'embed' ? (
                  <iframe 
                    src={cam.streamUrl} 
                    title={cam.name}
                    className="w-full h-full border-0"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                ) : cam.streamType === 'rtsp' ? (
                  /* RTSP String Notice Player */
                  <div className="p-6 text-center text-gray-300 space-y-3">
                    <Radio className="mx-auto text-green-400 animate-pulse" size={36} />
                    <div>
                      <p className="text-xs font-bold text-white">RTSP Stream Configured</p>
                      <p className="text-[11px] text-gray-400 font-mono mt-1 break-all bg-black/60 p-2 rounded-lg border border-gray-800">
                        {cam.streamUrl}
                      </p>
                    </div>
                    <p className="text-[10px] text-amber-300 bg-amber-950/60 p-2 rounded-xl border border-amber-800/50">
                      💡 Browsers require MediaMTX / HLS gateway to play raw RTSP directly. Click "Connection Guide" above for 1-click gateway setup!
                    </p>
                  </div>
                ) : (
                  /* HTML5 Video / MP4 / HLS Stream */
                  <video
                    src={cam.streamUrl}
                    autoPlay
                    loop
                    playsInline
                    muted={isMuted}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      const videoEl = e.currentTarget;
                      const errCode = videoEl.error ? videoEl.error.code : 0;
                      console.warn(`Video stream playback notice for ${cam.name}: code ${errCode}`);
                    }}
                  />
                )}

                {/* Video Controls Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 opacity-0 group-hover/player:opacity-100 transition-opacity p-4 flex flex-col justify-between">
                  <div className="flex justify-between items-center text-white">
                    <span className="text-xs font-mono bg-black/60 px-2.5 py-1 rounded-lg backdrop-blur-sm border border-white/10">
                      REC • {new Date().toLocaleTimeString()}
                    </span>
                    <span className="text-xs font-bold text-green-400 bg-black/60 px-2 py-1 rounded-lg backdrop-blur-sm">
                      1080p HD
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-white">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleMute(cam.id)}
                        className="p-2 bg-white/20 hover:bg-white/30 rounded-xl backdrop-blur-md transition-all"
                        title={isMuted ? "Unmute Audio" : "Mute Audio"}
                      >
                        {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setFullscreenCam(cam)}
                        className="p-2 bg-white/20 hover:bg-white/30 rounded-xl backdrop-blur-md transition-all flex items-center gap-1.5 text-xs font-bold"
                      >
                        <Maximize2 size={16} /> Fullscreen
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer info & notes */}
              {cam.notes && (
                <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100 text-xs text-gray-600 flex items-start gap-2">
                  <Info size={14} className="text-gray-400 shrink-0 mt-0.5" />
                  <span>{cam.notes}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Fullscreen Video Modal */}
      <AnimatePresence>
        {fullscreenCam && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between p-6"
          >
            <div className="flex justify-between items-center text-white">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></span>
                <div>
                  <h3 className="text-lg font-bold">{fullscreenCam.name}</h3>
                  <p className="text-xs text-gray-400">{fullscreenCam.location} • {fullscreenCam.ipAddress || 'Stream Active'}</p>
                </div>
              </div>

              <button
                onClick={() => setFullscreenCam(null)}
                className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-2xl transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <div className="flex-1 my-4 relative flex items-center justify-center max-h-[80vh]">
              {fullscreenCam.streamType === 'embed' ? (
                <iframe 
                  src={fullscreenCam.streamUrl} 
                  title={fullscreenCam.name}
                  className="w-full h-full rounded-2xl border-0"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  src={fullscreenCam.streamUrl}
                  autoPlay
                  controls
                  loop
                  playsInline
                  className="w-full h-full object-contain max-h-[80vh] rounded-2xl"
                />
              )}
            </div>

            <div className="flex justify-between items-center text-gray-400 text-xs">
              <span>Shachaal Farm CCTV Operational Control</span>
              <span>Press ESC or X to close</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CONNECTION & INTEGRATION GUIDE MODAL */}
      <AnimatePresence>
        {showGuideModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              className="bg-white rounded-3xl max-w-3xl w-full p-6 md:p-8 space-y-6 shadow-2xl my-8 border border-gray-100 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-start border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-blue-50 text-blue-700 rounded-2xl">
                    <ShieldCheck size={28} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 font-serif italic">How to Connect Farm IP Cameras & NVRs</h3>
                    <p className="text-xs text-gray-500 font-medium">Step-by-step setup guide for Hikvision, Dahua, Reolink, Axis & generic IP cameras.</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowGuideModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-2xl transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Integration Protocols */}
              <div className="space-y-6 text-sm text-gray-700 leading-relaxed">
                <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 text-blue-900 text-xs font-medium space-y-1">
                  <div className="flex items-center gap-2 font-bold text-blue-950 text-sm">
                    <Info size={18} /> Browser Streaming Standard
                  </div>
                  <p>
                    Modern web browsers require HLS (<code className="bg-blue-100 px-1 rounded font-mono">.m3u8</code>), HTTP/MP4, MJPEG, or WebEmbed feeds.
                    If your cameras output raw RTSP feeds (e.g. <code className="bg-blue-100 px-1 rounded font-mono">rtsp://192.168.1.64:554/...</code>), use an RTSP Gateway (explained below) to stream directly into the browser in real time.
                  </p>
                </div>

                {/* Option 1: MediaMTX / go2rtc Gateway */}
                <div className="space-y-3">
                  <h4 className="font-bold text-gray-900 text-base flex items-center gap-2">
                    <span className="w-6 h-6 bg-green-700 text-white rounded-full flex items-center justify-center text-xs font-mono font-bold">1</span>
                    Option A: RTSP to HLS Gateway (Recommended for Farm Networks)
                  </h4>
                  <p className="text-xs text-gray-600">
                    Install <strong>MediaMTX</strong> (formerly rtsp-simple-server) or <strong>go2rtc</strong> on your local farm gateway or server (or Raspberry Pi).
                  </p>
                  <div className="bg-gray-900 text-gray-200 p-4 rounded-2xl font-mono text-xs space-y-2 overflow-x-auto">
                    <p className="text-green-400"># 1. Download & run MediaMTX on your farm network server:</p>
                    <p className="text-gray-300">./mediamtx</p>
                    <p className="text-green-400"># 2. Add your camera RTSP string in mediamtx.yml:</p>
                    <p className="text-gray-300">paths:</p>
                    <p className="text-gray-300">  dairy_cam:</p>
                    <p className="text-gray-300">    source: rtsp://admin:password@192.168.1.101:554/Streaming/Channels/101</p>
                    <p className="text-green-400"># 3. Enter the HLS URL into the Shachaal Farm Camera Form:</p>
                    <p className="text-yellow-300">http://192.168.1.100:8888/dairy_cam/index.m3u8</p>
                  </div>
                </div>

                {/* Option 2: RTSP Stream Formats by Brand */}
                <div className="space-y-3">
                  <h4 className="font-bold text-gray-900 text-base flex items-center gap-2">
                    <span className="w-6 h-6 bg-green-700 text-white rounded-full flex items-center justify-center text-xs font-mono font-bold">2</span>
                    Standard Camera RTSP Stream Syntaxes
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200 space-y-1">
                      <span className="font-bold text-gray-900">Hikvision NVR / IP Cam:</span>
                      <p className="font-mono text-[11px] text-gray-600 break-all">rtsp://admin:pass@IP:554/Streaming/Channels/101</p>
                    </div>
                    <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200 space-y-1">
                      <span className="font-bold text-gray-900">Dahua NVR / IP Cam:</span>
                      <p className="font-mono text-[11px] text-gray-600 break-all">rtsp://admin:pass@IP:554/cam/realmonitor?channel=1&subtype=0</p>
                    </div>
                    <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200 space-y-1">
                      <span className="font-bold text-gray-900">Reolink IP Camera:</span>
                      <p className="font-mono text-[11px] text-gray-600 break-all">rtsp://admin:pass@IP:554/h264Preview_01_main</p>
                    </div>
                    <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200 space-y-1">
                      <span className="font-bold text-gray-900">Axis / Generic ONVIF:</span>
                      <p className="font-mono text-[11px] text-gray-600 break-all">rtsp://admin:pass@IP:554/axis-media/media.amp</p>
                    </div>
                  </div>
                </div>

                {/* Option 3: Web Embed / Cloud NVR */}
                <div className="space-y-2">
                  <h4 className="font-bold text-gray-900 text-base flex items-center gap-2">
                    <span className="w-6 h-6 bg-green-700 text-white rounded-full flex items-center justify-center text-xs font-mono font-bold">3</span>
                    Option B: Web Embed / Cloud Dashboard Link
                  </h4>
                  <p className="text-xs text-gray-600">
                    If your farm uses cloud camera services (e.g., Camcloud, Eagle Eye, Tuya Web, or YouTube Live Farm Stream), select <strong>Web Embed</strong> and paste the iframe embed URL directly!
                  </p>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex justify-between items-center border-t border-gray-100 pt-4">
                <span className="text-xs text-gray-400 font-medium">Shachaal Farm Surveillance v2.4</span>
                <button
                  onClick={() => setShowGuideModal(false)}
                  className="px-6 py-2.5 bg-green-700 text-white rounded-2xl text-xs font-bold hover:bg-green-800 transition-all shadow-sm"
                >
                  Got It, Close Guide
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ADD / EDIT CAMERA MODAL */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              className="bg-white rounded-3xl max-w-xl w-full p-6 md:p-8 space-y-6 shadow-2xl my-8 border border-gray-100"
            >
              <div className="flex justify-between items-center border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-green-50 text-green-700 rounded-2xl">
                    <Video size={24} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">
                      {editingCamera ? 'Configure Camera Stream' : 'Add New CCTV Feed'}
                    </h3>
                    <p className="text-xs text-gray-500">Connect a live IP camera, HLS feed, or video channel.</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-2xl transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveCamera} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1 px-1">Camera Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Dairy Barn Milking Station"
                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1 px-1">Location / Zone</label>
                    <input
                      type="text"
                      value={formLocation}
                      onChange={(e) => setFormLocation(e.target.value)}
                      placeholder="e.g. Poultry Shed 2"
                      className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1 px-1">Stream Format *</label>
                    <select
                      value={formStreamType}
                      onChange={(e) => setFormStreamType(e.target.value as any)}
                      className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-green-600 appearance-none"
                    >
                      <option value="mp4">Direct Video URL (MP4/WebM)</option>
                      <option value="hls">HLS Stream (.m3u8)</option>
                      <option value="embed">Web Embed / Cloud Dashboard (iframe)</option>
                      <option value="rtsp">Raw RTSP URL String</option>
                      <option value="mjpeg">MJPEG Stream</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1 px-1">Stream / Feed URL *</label>
                  <input
                    type="url"
                    required
                    value={formStreamUrl}
                    onChange={(e) => setFormStreamUrl(e.target.value)}
                    placeholder="e.g. http://192.168.1.100:8888/dairy/index.m3u8 or video URL"
                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-mono text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1 px-1">IP Address (Optional)</label>
                    <input
                      type="text"
                      value={formIpAddress}
                      onChange={(e) => setFormIpAddress(e.target.value)}
                      placeholder="192.168.1.101"
                      className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-mono text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1 px-1">RTSP Port (Optional)</label>
                    <input
                      type="number"
                      value={formPort}
                      onChange={(e) => setFormPort(Number(e.target.value))}
                      placeholder="554"
                      className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-mono text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1 px-1">Notes & Security Context</label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="e.g. High-definition camera covering feed troughs and entrance gate."
                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-5 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-2xl text-xs font-bold transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-3 bg-green-700 hover:bg-green-800 text-white rounded-2xl text-xs font-bold transition-all shadow-md flex items-center gap-2"
                  >
                    <CheckCircle2 size={16} />
                    {isSubmitting ? 'Saving...' : (editingCamera ? 'Update Feed' : 'Save Camera Feed')}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
