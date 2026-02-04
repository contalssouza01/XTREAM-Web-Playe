
import { Credentials, XtreamAuthResponse, XtreamStream, XtreamCategory, XtreamVodStream, XtreamSeriesStream, XtreamSeriesInfo, ContentType } from '../types';

const normalizeUrl = (url: string): string => {
  let cleanUrl = url.trim();
  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    cleanUrl = `http://${cleanUrl}`;
  }
  return cleanUrl.replace(/\/$/, '');
};

const getInternalProxyUrl = (url: string) => {
  return `/api/proxy?url=${encodeURIComponent(url)}`;
};

const fetchWithProxy = async (url: string, useProxy?: boolean) => {
  // Use internal proxy for API calls if needed
  const needsProxy = useProxy || (typeof window !== 'undefined' && window.location.protocol === 'https:' && url.startsWith('http:'));
  const finalUrl = needsProxy ? getInternalProxyUrl(url) : url;
  return fetch(finalUrl);
};

export const authenticateUser = async (creds: Credentials): Promise<XtreamAuthResponse> => {
  const baseUrl = normalizeUrl(creds.url);
  const rawUrl = `${baseUrl}/player_api.php?username=${creds.username}&password=${creds.password}`;

  try {
    const response = await fetchWithProxy(rawUrl, creds.useProxy);
    if (!response.ok) throw new Error(`Network response was not ok: ${response.statusText}`);
    const data: XtreamAuthResponse = await response.json();
    
    if (data.user_info) {
        // eslint-disable-next-line eqeqeq
        if (data.user_info.auth != 1) throw new Error('Authentication failed. Invalid credentials.');
    } else {
        throw new Error('Invalid server response structure.');
    }
    return data;
  } catch (error) {
    console.error("Login Error:", error);
    throw error;
  }
};

export const getLiveStreams = async (creds: Credentials): Promise<XtreamStream[]> => {
  const baseUrl = normalizeUrl(creds.url);
  const rawUrl = `${baseUrl}/player_api.php?username=${creds.username}&password=${creds.password}&action=get_live_streams`;

  try {
    const response = await fetchWithProxy(rawUrl, creds.useProxy);
    if (!response.ok) throw new Error('Failed to fetch streams');
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Invalid stream list format.');
    return data as XtreamStream[];
  } catch (error) {
    console.error("Fetch Streams Error:", error);
    throw error;
  }
};

export const getVodStreams = async (creds: Credentials): Promise<XtreamVodStream[]> => {
  const baseUrl = normalizeUrl(creds.url);
  const rawUrl = `${baseUrl}/player_api.php?username=${creds.username}&password=${creds.password}&action=get_vod_streams`;

  try {
    const response = await fetchWithProxy(rawUrl, creds.useProxy);
    if (!response.ok) throw new Error('Failed to fetch movies');
    const data = await response.json();
    if (!Array.isArray(data)) return [];
    return data as XtreamVodStream[];
  } catch (error) {
    console.error("Fetch Movies Error:", error);
    return [];
  }
};

export const getSeries = async (creds: Credentials): Promise<XtreamSeriesStream[]> => {
  const baseUrl = normalizeUrl(creds.url);
  const rawUrl = `${baseUrl}/player_api.php?username=${creds.username}&password=${creds.password}&action=get_series`;

  try {
    const response = await fetchWithProxy(rawUrl, creds.useProxy);
    if (!response.ok) throw new Error('Failed to fetch series');
    const data = await response.json();
    if (!Array.isArray(data)) return [];
    return data as XtreamSeriesStream[];
  } catch (error) {
    console.error("Fetch Series Error:", error);
    return [];
  }
};

export const getSeriesInfo = async (creds: Credentials, seriesId: number): Promise<XtreamSeriesInfo> => {
  const baseUrl = normalizeUrl(creds.url);
  const rawUrl = `${baseUrl}/player_api.php?username=${creds.username}&password=${creds.password}&action=get_series_info&series_id=${seriesId}`;

  try {
    const response = await fetchWithProxy(rawUrl, creds.useProxy);
    if (!response.ok) throw new Error('Failed to fetch series info');
    const data = await response.json();
    if (!data.episodes) throw new Error('No episodes found for this series');
    return data as XtreamSeriesInfo;
  } catch (error) {
    console.error("Fetch Series Info Error:", error);
    throw error;
  }
};

export const getCategories = async (creds: Credentials, type: ContentType = 'live'): Promise<XtreamCategory[]> => {
  const baseUrl = normalizeUrl(creds.url);
  let action = 'get_live_categories';
  if (type === 'movie') action = 'get_vod_categories';
  if (type === 'series') action = 'get_series_categories';

  const rawUrl = `${baseUrl}/player_api.php?username=${creds.username}&password=${creds.password}&action=${action}`;

  try {
    const response = await fetchWithProxy(rawUrl, creds.useProxy);
    if (!response.ok) throw new Error('Failed to fetch categories');
    const data = await response.json();
    if (!Array.isArray(data)) return [];
    return data as XtreamCategory[];
  } catch (error) {
    console.error(`Fetch ${type} Categories Error:`, error);
    return [];
  }
};

export const constructStreamUrl = (
    creds: Credentials, 
    streamId: number | string, 
    type: ContentType, 
    extension: string = 'm3u8'
): string => {
  const baseUrl = normalizeUrl(creds.url);
  
  let prefix = 'live';
  if (type === 'movie') prefix = 'movie';
  if (type === 'series') prefix = 'series';

  const streamUrl = `${baseUrl}/${prefix}/${creds.username}/${creds.password}/${streamId}.${extension}`;
  
  const needsProxy = creds.useProxy || (typeof window !== 'undefined' && window.location.protocol === 'https:' && streamUrl.startsWith('http:'));
  
  // Always use internal proxy for streaming content on Vercel
  // Now that api/proxy.ts handles streaming properly, this is the best way to avoid mixed content
  if (needsProxy) {
      return getInternalProxyUrl(streamUrl);
  }
  
  return streamUrl;
};
