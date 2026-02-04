
import React, { useEffect, useState, useMemo } from 'react';
import { Credentials, XtreamStream, XtreamCategory, XtreamVodStream, XtreamSeriesStream, ContentType, XtreamSeriesInfo, XtreamEpisode, FavoriteItem } from '../types';
import { getLiveStreams, getVodStreams, getSeries, getCategories, constructStreamUrl, getSeriesInfo } from '../services/api';
import VideoPlayer from './VideoPlayer';
import { LogOut, Search, Tv, ListFilter, RefreshCw, AlertTriangle, Film, Layers, ChevronDown, PlayCircle, ArrowLeft, Calendar, Heart } from 'lucide-react';

interface DashboardProps {
  user: Credentials;
  onLogout: () => void;
}

const ITEMS_PER_PAGE = 48;

const Dashboard: React.FC<DashboardProps> = ({ user, onLogout }) => {
  // Data States
  const [activeTab, setActiveTab] = useState<ContentType>('live');
  const [liveStreams, setLiveStreams] = useState<XtreamStream[]>([]);
  const [vodStreams, setVodStreams] = useState<XtreamVodStream[]>([]);
  const [seriesList, setSeriesList] = useState<XtreamSeriesStream[]>([]);
  const [categories, setCategories] = useState<XtreamCategory[]>([]);
  
  // Favorites State (Lazy init from LocalStorage)
  const [favorites, setFavorites] = useState<FavoriteItem[]>(() => {
      if (typeof window === 'undefined') return [];
      try {
          const saved = localStorage.getItem(`xtream_favorites_${user.username}`);
          return saved ? JSON.parse(saved) : [];
      } catch (e) {
          console.error("Failed to load favorites", e);
          return [];
      }
  });

  // Save favorites to LocalStorage whenever they change
  useEffect(() => {
      localStorage.setItem(`xtream_favorites_${user.username}`, JSON.stringify(favorites));
  }, [favorites, user.username]);
  
  // Selection States
  const [selectedStream, setSelectedStream] = useState<XtreamStream | XtreamVodStream | FavoriteItem | null>(null);
  const [selectedSeries, setSelectedSeries] = useState<XtreamSeriesStream | FavoriteItem | null>(null);
  const [seriesInfo, setSeriesInfo] = useState<XtreamSeriesInfo | null>(null);
  const [selectedSeason, setSelectedSeason] = useState<string>('1');
  const [selectedEpisode, setSelectedEpisode] = useState<XtreamEpisode | null>(null);

  // UI States
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);

  const loadContent = async (showLoading = true) => {
    if (activeTab === 'favorites') {
        setIsLoading(false);
        // Reset category to show all favorites
        setSelectedCategory('all');
        return;
    }

    if (showLoading) setIsLoading(true);
    setIsRefreshing(true);
    setError(null);

    try {
      const categoriesData = await getCategories(user, activeTab as any);
      setCategories(categoriesData);
      
      if (categoriesData.length > 0) {
          setSelectedCategory(categoriesData[0].category_id);
      } else {
          setSelectedCategory('all');
      }

      if (activeTab === 'live') {
        const data = await getLiveStreams(user);
        setLiveStreams(data);
      } else if (activeTab === 'movie') {
        const data = await getVodStreams(user);
        setVodStreams(data);
      } else if (activeTab === 'series') {
        const data = await getSeries(user);
        setSeriesList(data);
      }

    } catch (error: any) {
      console.error("Error loading data:", error);
      setError(error.message || "Failed to load content.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadContent(true);
    setSelectedStream(null);
    setSelectedSeries(null);
    setSeriesInfo(null);
    setSelectedEpisode(null);
    setSearchTerm('');
    setVisibleCount(ITEMS_PER_PAGE);
  }, [activeTab, user]);

  useEffect(() => {
    setVisibleCount(ITEMS_PER_PAGE);
  }, [searchTerm, selectedCategory]);

  const filteredItems = useMemo(() => {
    let items: any[] = [];
    if (activeTab === 'live') items = liveStreams;
    else if (activeTab === 'movie') items = vodStreams;
    else if (activeTab === 'series') items = seriesList;
    else if (activeTab === 'favorites') items = favorites;

    return items.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
      // Favorites tab doesn't have categories, show everything
      const matchesCategory = activeTab === 'favorites' || selectedCategory === 'all' || item.category_id === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [activeTab, liveStreams, vodStreams, seriesList, favorites, searchTerm, selectedCategory]);

  const visibleItems = useMemo(() => {
      return filteredItems.slice(0, visibleCount);
  }, [filteredItems, visibleCount]);

  const handleLoadMore = () => {
      setVisibleCount(prev => prev + ITEMS_PER_PAGE);
  };

  // --- FAVORITES LOGIC ---
  const isFavorite = (item: any) => {
      const id = item.id || item.stream_id || item.series_id;
      const type = item.type || activeTab;
      // Loose equality to match number vs string ids
      // eslint-disable-next-line eqeqeq
      return favorites.some(f => f.id == id && f.type === type);
  };

  const toggleFavorite = (e: React.MouseEvent, item: any) => {
      e.stopPropagation(); // Prevent card click
      const id = item.id || item.stream_id || item.series_id;
      const type = item.type || activeTab;

      if (isFavorite(item)) {
          // eslint-disable-next-line eqeqeq
          setFavorites(prev => prev.filter(f => !(f.id == id && f.type === type)));
      } else {
          // Create normalized Favorite object
          const newFav: FavoriteItem = {
              id: id,
              name: item.name,
              type: type as any,
              poster: item.stream_icon || item.cover || item.poster || '',
              extension: item.container_extension || item.extension,
              // Map back for compatibility when selected
              stream_id: type !== 'series' ? id : undefined,
              series_id: type === 'series' ? id : undefined,
              stream_icon: item.stream_icon || item.poster,
              cover: item.cover || item.poster,
              container_extension: item.container_extension || item.extension
          };
          setFavorites(prev => [...prev, newFav]);
      }
  };
  // -----------------------

  const handleItemSelect = async (item: any) => {
    // Determine the type correctly (it might be a favorite item with explicit type)
    const itemType = item.type || activeTab;
    const isSeries = itemType === 'series';

    if (isSeries) {
        setIsLoading(true);
        setSelectedSeries(item);
        // Important: clear stream selection when entering series mode to hide player
        setSelectedStream(null);
        setError(null);
        try {
            const sId = item.series_id || item.id;
            const info = await getSeriesInfo(user, sId);
            setSeriesInfo(info);
            const seasons = Object.keys(info.episodes);
            if (seasons.length > 0) setSelectedSeason(seasons[0]);
        } catch (err: any) {
            setError("Could not load series episodes.");
            setSelectedSeries(null);
        } finally {
            setIsLoading(false);
        }
        return;
    }
    
    // It is a Movie or Live Channel
    // Important: Clear series state so the player knows we are in single-stream mode
    setSelectedSeries(null);
    setSeriesInfo(null);
    setSelectedEpisode(null);
    
    setSelectedStream(item);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToGrid = () => {
      setSelectedSeries(null);
      setSeriesInfo(null);
      setSelectedEpisode(null);
      setError(null);
  };

  const handleEpisodeSelect = (episode: XtreamEpisode) => {
      setSelectedEpisode(episode);
      window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getStreamUrl = (item: any) => {
    // Handle Series Episode
    if (activeTab === 'series' || (activeTab === 'favorites' && selectedSeries)) {
        if (selectedEpisode) {
            return constructStreamUrl(user, selectedEpisode.id, 'series', selectedEpisode.container_extension);
        }
    }
    
    // Handle Item from Grid (Live/Movie/Favorite)
    const type = item.type || activeTab;
    const id = item.stream_id || item.id;
    // Prefer the extension saved in the favorite item, fallback to m3u8
    const extension = item.container_extension || item.extension || 'm3u8';
    
    if (type === 'movie') {
        return constructStreamUrl(user, id, 'movie', extension);
    }
    
    // Default to Live
    return constructStreamUrl(user, id, 'live', 'm3u8');
  };

  const renderVideoPlayer = () => {
    // Logic: If in series mode (tab=series OR favorites with a series selected), use selectedEpisode.
    // Otherwise use selectedStream (which is for Live/Movies).
    const isSeriesContext = activeTab === 'series' || (activeTab === 'favorites' && selectedSeries);
    const item = isSeriesContext ? selectedEpisode : selectedStream;
    
    if (!item) return null;

    let poster = '';
    let name = '';

    if (isSeriesContext && selectedEpisode && seriesInfo) {
        poster = selectedEpisode.info.movie_image || seriesInfo.info.cover;
        name = `${selectedEpisode.title}`;
    } else {
        poster = (item as any).stream_icon || (item as any).poster;
        name = (item as any).name;
    }

    // Unique key to force player re-mount on change
    const itemId = (item as any).id || (item as any).stream_id;
    const playerKey = isSeriesContext ? `series-ep-${itemId}` : `stream-${itemId}`;

    return (
         <div className="w-full max-w-4xl mx-auto mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="space-y-4">
                 <VideoPlayer 
                    key={playerKey}
                    src={getStreamUrl(item)}
                    channelName={name}
                    poster={poster}
                 />
                 <div className="flex items-start gap-4 p-4 bg-slate-800 rounded-xl border border-slate-700">
                    <div className="w-12 h-12 bg-slate-900 rounded-lg flex items-center justify-center overflow-hidden border border-slate-700 shrink-0">
                        {poster && poster.startsWith('http') ? (
                            <img src={poster} alt="Logo" className="w-full h-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
                        ) : (
                            <Tv className="text-slate-600" />
                        )}
                    </div>
                    <div className="overflow-hidden">
                        <h2 className="text-xl font-bold text-white truncate">{name}</h2>
                        <p className="text-emerald-400 text-sm font-medium">
                            {isSeriesContext && seriesInfo ? `${seriesInfo.info.name} - S${selectedSeason}` : ''}
                        </p>
                    </div>
                 </div>
            </div>
        </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col">
      <header className="bg-slate-800 border-b border-slate-700 sticky top-0 z-30 shadow-lg">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
             <div className="p-2 bg-emerald-500/10 rounded-lg hidden sm:block">
                <Tv className="text-emerald-400 w-6 h-6" />
             </div>
             <div>
                 <h1 className="font-bold text-lg leading-tight truncate max-w-[150px] sm:max-w-none">{user.profileName}</h1>
                 <p className="text-xs text-slate-400">XTREAM Player</p>
             </div>
          </div>

          {!selectedSeries && (
              <div className="flex-1 max-w-md mx-4 hidden md:block">
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder={`Search ${activeTab === 'favorites' ? 'Favorites' : activeTab}...`}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-full py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                  <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                </div>
              </div>
          )}

          <div className="flex items-center gap-2">
            {!selectedSeries && activeTab !== 'favorites' && (
                <button
                    onClick={() => loadContent(false)}
                    disabled={isRefreshing}
                    className={`p-2 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition ${isRefreshing ? 'animate-spin text-emerald-500' : ''}`}
                    title="Refresh"
                >
                    <RefreshCw size={20} />
                </button>
            )}
            <button 
                onClick={onLogout}
                className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-medium ml-2"
            >
                <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        {!selectedSeries && (
            <div className="md:hidden px-4 pb-3">
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder="Search..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-emerald-500"
                  />
                  <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                </div>
            </div>
        )}

        {!selectedSeries && (
            <div className="flex px-4 gap-4 overflow-x-auto border-t border-slate-700/50 bg-slate-800/50">
                <button 
                    onClick={() => setActiveTab('live')}
                    className={`flex items-center gap-2 py-3 px-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'live' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}`}
                >
                    <Tv size={18} /> Live TV
                </button>
                <button 
                    onClick={() => setActiveTab('movie')}
                    className={`flex items-center gap-2 py-3 px-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'movie' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}`}
                >
                    <Film size={18} /> Movies
                </button>
                <button 
                    onClick={() => setActiveTab('series')}
                    className={`flex items-center gap-2 py-3 px-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'series' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}`}
                >
                    <Layers size={18} /> Series
                </button>
                <button 
                    onClick={() => setActiveTab('favorites')}
                    className={`flex items-center gap-2 py-3 px-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'favorites' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}`}
                >
                    <Heart size={18} className={activeTab === 'favorites' ? 'fill-emerald-400' : ''} /> Favorites
                </button>
            </div>
        )}
      </header>

      <div className="flex flex-1 overflow-hidden">
        {!selectedSeries && activeTab !== 'favorites' && (
            <aside className="w-64 bg-slate-900 border-r border-slate-800 hidden md:flex flex-col shrink-0">
                <div className="p-4 border-b border-slate-800 flex items-center gap-2">
                    <ListFilter className="w-4 h-4 text-emerald-500" />
                    <span className="font-semibold text-sm uppercase tracking-wider text-slate-400">Categories</span>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                    <button
                        onClick={() => setSelectedCategory('all')}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${selectedCategory === 'all' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
                    >
                        All <span className="text-xs opacity-60 ml-1">({activeTab === 'live' ? liveStreams.length : activeTab === 'movie' ? vodStreams.length : seriesList.length})</span>
                    </button>
                    {categories.map(cat => (
                        <button
                            key={cat.category_id}
                            onClick={() => setSelectedCategory(cat.category_id)}
                            className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors truncate ${selectedCategory === cat.category_id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
                        >
                            {cat.category_name}
                        </button>
                    ))}
                </div>
            </aside>
        )}

        <main className="flex-1 flex flex-col overflow-hidden relative bg-slate-900">
           {!selectedSeries && activeTab !== 'favorites' && (
               <div className="md:hidden p-4 bg-slate-800/50">
                 <div className="relative">
                     <select 
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 text-white text-sm rounded-lg p-2.5 pr-8 focus:ring-emerald-500 focus:border-emerald-500 appearance-none"
                     >
                        <option value="all">All Categories</option>
                        {categories.map(cat => (
                            <option key={cat.category_id} value={cat.category_id}>{cat.category_name}</option>
                        ))}
                     </select>
                     <ChevronDown className="absolute right-3 top-3 w-4 h-4 text-slate-500 pointer-events-none" />
                 </div>
               </div>
           )}

           <div className="flex-1 overflow-y-auto p-4 md:p-6 custom-scrollbar flex flex-col">
                <div className="flex-1">
                    {error && (
                        <div className="mb-6 bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-center gap-3">
                            <AlertTriangle className="text-red-500 shrink-0" />
                            <div>
                                <p className="text-red-400 font-medium">Failed to load content</p>
                                <p className="text-red-400/80 text-sm">{error}</p>
                            </div>
                            <button onClick={() => loadContent()} className="ml-auto bg-red-500/20 hover:bg-red-500/30 text-red-400 px-3 py-1 rounded-lg text-sm transition">Retry</button>
                        </div>
                    )}

                    {isLoading && (
                        <div className="flex flex-col items-center justify-center py-20">
                            <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                            <p className="text-slate-400">Loading...</p>
                        </div>
                    )}

                    {selectedSeries && seriesInfo && !isLoading && (
                        <div className="animate-in fade-in duration-300">
                            <button 
                                onClick={handleBackToGrid}
                                className="flex items-center gap-2 text-slate-400 hover:text-white mb-6 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors"
                            >
                                <ArrowLeft size={20} /> Back to Series List
                            </button>

                            {renderVideoPlayer()}

                            <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-8">
                                <div className="space-y-4">
                                    <div className="aspect-[2/3] rounded-xl overflow-hidden shadow-2xl border border-slate-700 bg-black/40">
                                        <img 
                                            src={seriesInfo.info.cover} 
                                            alt={seriesInfo.info.name}
                                            className="w-full h-full object-cover" 
                                        />
                                    </div>
                                    <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                                        <h2 className="text-xl font-bold mb-2">{seriesInfo.info.name}</h2>
                                        <div className="flex flex-wrap gap-2 mb-3">
                                            {seriesInfo.info.rating && <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-1 rounded">★ {seriesInfo.info.rating}</span>}
                                            {seriesInfo.info.releaseDate && <span className="text-xs bg-slate-700 text-slate-300 px-2 py-1 rounded flex items-center gap-1"><Calendar size={10} /> {seriesInfo.info.releaseDate}</span>}
                                        </div>
                                        <p className="text-slate-400 text-sm leading-relaxed">{seriesInfo.info.plot}</p>
                                        <div className="mt-4 pt-4 border-t border-slate-700/50 space-y-2">
                                            <p className="text-xs text-slate-500"><strong className="text-slate-400">Genre:</strong> {seriesInfo.info.genre}</p>
                                            <p className="text-xs text-slate-500"><strong className="text-slate-400">Cast:</strong> {seriesInfo.info.cast}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex-1">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="text-lg font-bold flex items-center gap-2">
                                            <Layers className="text-emerald-500" size={20} />
                                            Seasons
                                        </h3>
                                        <select 
                                            value={selectedSeason}
                                            onChange={(e) => setSelectedSeason(e.target.value)}
                                            className="bg-slate-800 border border-slate-700 text-white text-sm rounded-lg px-4 py-2 focus:ring-emerald-500 focus:border-emerald-500"
                                        >
                                            {Object.keys(seriesInfo.episodes).map(season => (
                                                <option key={season} value={season}>Season {season}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="grid gap-3">
                                        {seriesInfo.episodes[selectedSeason]?.map((ep) => (
                                            <button
                                                key={ep.id}
                                                onClick={() => handleEpisodeSelect(ep)}
                                                className={`flex items-center gap-4 p-3 rounded-xl border transition-all text-left group
                                                    ${selectedEpisode?.id === ep.id 
                                                        ? 'bg-emerald-600/20 border-emerald-500/50' 
                                                        : 'bg-slate-800 border-slate-700 hover:bg-slate-700 hover:border-slate-600'
                                                    }
                                                `}
                                            >
                                                <div className="w-32 aspect-video bg-black/40 rounded-lg overflow-hidden shrink-0 relative">
                                                    {ep.info.movie_image ? (
                                                        <img src={ep.info.movie_image} alt="" className="w-full h-full object-cover" />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center"><Film className="text-slate-700" /></div>
                                                    )}
                                                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                                                        <PlayCircle className="text-white w-8 h-8" />
                                                    </div>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <h4 className={`font-medium truncate ${selectedEpisode?.id === ep.id ? 'text-emerald-400' : 'text-slate-200'}`}>
                                                        {ep.episode_num}. {ep.title}
                                                    </h4>
                                                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{ep.info.plot}</p>
                                                </div>
                                            </button>
                                        ))}
                                        {(!seriesInfo.episodes[selectedSeason] || seriesInfo.episodes[selectedSeason].length === 0) && (
                                            <div className="text-center py-10 text-slate-500">
                                                No episodes found for this season.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {!selectedSeries && !isLoading && (
                        <>
                            {renderVideoPlayer()}

                            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                                <span className="w-1 h-6 bg-emerald-500 rounded-full"></span>
                                {activeTab === 'live' ? 'Channels' : activeTab === 'movie' ? 'Movies' : activeTab === 'series' ? 'Series List' : 'My Favorites'} 
                                <span className="text-slate-500 text-sm font-normal">({filteredItems.length})</span>
                            </h3>
                            
                            {filteredItems.length === 0 ? (
                                <div className="text-center py-12 bg-slate-800/50 rounded-xl border border-dashed border-slate-700">
                                    <div className="flex flex-col items-center justify-center text-slate-500">
                                        {activeTab === 'favorites' ? (
                                            <>
                                                <Heart className="w-10 h-10 mb-2 opacity-50" />
                                                <p>No favorites yet.</p>
                                                <p className="text-sm mt-1">Click the heart icon on any item to save it here.</p>
                                            </>
                                        ) : (
                                            <>
                                                <Search className="w-10 h-10 mb-2 opacity-50" />
                                                <p>No content found.</p>
                                                <button onClick={() => {setSearchTerm(''); setSelectedCategory('all');}} className="mt-2 text-emerald-500 hover:text-emerald-400 text-sm font-medium">
                                                    Clear filters
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                                        {visibleItems.map(item => {
                                            const type = item.type || activeTab;
                                            const id = item.stream_id || item.series_id || item.id;
                                            const icon = item.stream_icon || item.cover || item.poster;
                                            
                                            return (
                                            <button
                                                key={`${type}-${id}`}
                                                onClick={() => handleItemSelect(item)}
                                                className={`group relative flex flex-col gap-2 p-2 rounded-xl border transition-all duration-200 text-left h-full
                                                    ${selectedStream?.stream_id === id 
                                                        ? 'bg-emerald-600/20 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.2)]' 
                                                        : 'bg-slate-800 border-slate-700 hover:bg-slate-700 hover:border-slate-600'
                                                    }
                                                `}
                                            >
                                                <div className="aspect-[2/3] w-full bg-black/20 rounded-lg flex items-center justify-center overflow-hidden relative">
                                                    {icon ? (
                                                        <img 
                                                            src={icon} 
                                                            alt="" 
                                                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" 
                                                            loading="lazy"
                                                            onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling?.classList.remove('hidden'); }}
                                                        />
                                                    ) : null}
                                                    <div className={`flex flex-col items-center justify-center ${icon ? 'hidden' : ''}`}>
                                                        {type === 'movie' ? <Film className="w-8 h-8 text-slate-600" /> : type === 'series' ? <Layers className="w-8 h-8 text-slate-600" /> : <Tv className="w-8 h-8 text-slate-600" />}
                                                    </div>
                                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                                                        <div className="bg-emerald-500 rounded-full p-3 shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-transform">
                                                            {type === 'series' ? <ListFilter className="text-white w-6 h-6" /> : <PlayCircle className="text-white w-6 h-6" />}
                                                        </div>
                                                    </div>
                                                    
                                                    {/* Botão de Favorito (coração) */}
                                                    <div 
                                                        className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 hover:bg-black/80 cursor-pointer transition-colors z-10 pointer-events-auto"
                                                        onClick={(e) => toggleFavorite(e, item)}
                                                        title={isFavorite(item) ? "Remove from Favorites" : "Add to Favorites"}
                                                    >
                                                        <Heart 
                                                            size={18} 
                                                            className={isFavorite(item) ? "fill-red-500 text-red-500" : "text-white"} 
                                                        />
                                                    </div>
                                                </div>
                                                <div className="w-full">
                                                    <p className={`text-sm font-medium leading-tight line-clamp-2 ${selectedStream?.stream_id === id ? 'text-emerald-400' : 'text-slate-200 group-hover:text-white'}`}>
                                                        {item.name}
                                                    </p>
                                                    {activeTab === 'favorites' && (
                                                        <p className="text-xs text-slate-500 capitalize mt-1">{item.type}</p>
                                                    )}
                                                </div>
                                            </button>
                                        )})}
                                    </div>
                                    {visibleCount < filteredItems.length && (
                                        <div className="mt-8 flex justify-center">
                                            <button 
                                                onClick={handleLoadMore}
                                                className="px-6 py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-full text-slate-300 font-medium transition shadow-lg"
                                            >
                                                Load More ({filteredItems.length - visibleCount} remaining)
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}
                        </>
                    )}
                </div>
                
                <footer className="py-8 text-center text-slate-600 text-sm border-t border-slate-800/50 mt-8">
                    <p>Desenvolvido por Luan Souza de Siqueira</p>
                </footer>
           </div>
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
