export interface MicroPostComment {
  id: string;
  authorName: string;
  text: string;
  timestamp: string;
  likes: number;
  dislikes: number;
}

export interface MicroPost {
  id: string;
  content: string;
  date: string;
  createdAtIso?: string;
  authorName?: string;
  likes?: number;
  dislikes?: number;
  comments?: MicroPostComment[];
  media?: {
    type: "image" | "video" | "audio" | "pdf";
    url: string;
    name?: string;
  }[];
  link?: {
    title: string;
    url: string;
  };
}

// Add your manual blog posts here
export const blogPosts: MicroPost[] = [
  {
    id: "post-1",
    content: "Welcome to my blog! Here I share thoughts, progress on AI projects, tech experiments, and updates. Feel free to explore! 🚀",
    date: "Oct 7, 2026, 3:30 PM",
  }
];
