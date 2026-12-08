// Core data models
export interface CommentContext {
  postText: string;
  commentText: string;
  postId?: string;
  commentId?: string;
}

export interface AIResponse {
  agreeAddValue: string;
  challenge: string;
  engageQuestion: string;
}

// Chrome extension message types
export interface ExtensionMessage {
  type:
    | 'GENERATE_REPLY'
    | 'INSERT_REPLY'
    | 'REGENERATE_REPLY'
    | 'API_ERROR'
    | 'ACTIVATE_EXTENSION'
    | 'CHECK_STATUS';
  payload?: unknown;
}

export interface GenerateReplyMessage extends ExtensionMessage {
  type: 'GENERATE_REPLY';
  payload: CommentContext;
}

export interface InsertReplyMessage extends ExtensionMessage {
  type: 'INSERT_REPLY';
  payload: {
    text: string;
    commentId: string;
  };
}

// LinkedIn DOM selectors
export interface LinkedInSelectors {
  post: string;
  comment: string;
  replyButton: string;
  replyBox: string;
  commentText: string;
  postText: string;
}

// Extension state
export interface ExtensionState {
  isActive: boolean;
  currentPostId?: string;
  apiKey?: string;
}

// API configuration
export interface APIConfig {
  model: string;
  maxTokens: number;
  temperature: number;
}
