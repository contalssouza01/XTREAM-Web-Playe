
// Data structure for the User Authentication Response
export interface XtreamAuthResponse {
  user_info: {
    username: string;
    password: string;
    message: string;
    auth: number; // 1 = success
    status: string;
    exp_date: string;
    is_trial: string;
    active_cons: string;
    created_at: string;
    max_connections: string;
  };
  server_info: {
    url: string;
    port: string;
    https_port: string;
    server_protocol: string;
    rtmp_port: string;
    timezone: string;
    timestamp_now: number;
    time_now: string;
  };
}

// Data structure for a Live Stream Channel
export interface XtreamStream {
  num: number;
  name: string;
  stream_type: string;
  stream_id: number;
  stream_icon: string;
  epg_channel_id: string;
  added: string;
  category_id: string;
  custom_sid: string;
  tv_archive: number;
  direct_source: string;
  tv_archive_duration: number;
}

// Data structure for VOD (Movies)
export interface XtreamVodStream {
  num: number;
  name: string;
  stream_type: string;
  stream_id: number;
  stream_icon: string;
  container_extension: string; // e.g. "mp4", "mkv"
  rating: string;
  added: string;
  category_id: string;
  direct_source: string;
}

// Data structure for Series List
export interface XtreamSeriesStream {
  num: number;
  name: string;
  series_id: number;
  cover: string;
  plot: string;
  cast: string;
  director: string;
  genre: string;
  releaseDate: string;
  last_modified: string;
  rating: string;
  category_id: string;
}

// Data structure for Series Details (Episodes & Info)
export interface XtreamEpisode {
  id: string;
  episode_num: string;
  title: string;
  container_extension: string;
  info: {
    duration: string;
    movie_image: string;
    plot: string;
    rating: string;
  };
}

export interface XtreamSeriesInfo {
  seasons: any[];
  info: {
    name: string;
    cover: string;
    plot: string;
    cast: string;
    director: string;
    genre: string;
    releaseDate: string;
    rating: string;
    backdrop_path: string[];
  };
  episodes: {
    [seasonNumber: string]: XtreamEpisode[];
  };
}

export interface XtreamCategory {
  category_id: string;
  category_name: string;
  parent_id: number;
}

// Credentials stored in local storage
export interface Credentials {
  profileName: string;
  url: string;
  username: string;
  password: string;
  useProxy?: boolean; // New field for CORS proxy
}

// Interface for saved favorites
export interface FavoriteItem {
  id: number | string;
  name: string;
  type: 'live' | 'movie' | 'series';
  poster: string;
  extension?: string;
  
  // Compatibility properties for mapping back to stream types
  stream_id?: number;
  series_id?: number;
  container_extension?: string;
  stream_icon?: string;
  cover?: string;
}

// Internal app state for routing/view
export enum AppView {
  LOGIN = 'LOGIN',
  DASHBOARD = 'DASHBOARD'
}

export type ContentType = 'live' | 'movie' | 'series' | 'favorites';
