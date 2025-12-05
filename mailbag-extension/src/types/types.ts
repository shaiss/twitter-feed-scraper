export interface Metrics {
  likes: string;
  replies: string;
  reposts: string;
  views?: string;
}

export interface ProfileData {
  followers: string;
  bio: string;
}

export interface Tweet {
  text: string;
  name: string;
  handle: string;
  link: string;
  metrics: Metrics;
}

export interface Reply extends Tweet {
  profile: ProfileData;
}

export interface ScrapedData {
  mainTweet: Tweet | null;
  replies: Reply[];
}

export interface MessageRequest {
  type: 'FETCH_PROFILE';
  handle: string;
}

export interface MessageResponse {
  success: boolean;
  data?: ProfileData;
  error?: string;
}

