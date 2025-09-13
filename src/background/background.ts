import {
  ExtensionMessage,
  GenerateReplyMessage,
  AIResponse,
  CommentContext,
} from '@/types';

// Initialize extension on install
chrome.runtime.onInstalled.addListener(() => {
  console.log('LinkedIn Comment Replier extension installed');

  // Create context menu item
  chrome.contextMenus.create({
    id: 'enable-comment-replier',
    title: 'Enable Comment Replier',
    contexts: ['page'],
    documentUrlPatterns: ['https://www.linkedin.com/*'],
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'enable-comment-replier' && tab?.id) {
    // Send message to content script to activate
    chrome.tabs.sendMessage(tab.id, {
      type: 'ACTIVATE_EXTENSION',
    });
  }
});

// Handle messages from content script
chrome.runtime.onMessage.addListener(
  (message: ExtensionMessage, _sender, sendResponse) => {
    if (message.type === 'GENERATE_REPLY') {
      const generateMessage = message as GenerateReplyMessage;
      generateAIResponse(generateMessage.payload)
        .then((response) => {
          sendResponse({ success: true, data: response });
        })
        .catch((error) => {
          console.error('Error generating AI response:', error);
          sendResponse({ success: false, error: error.message });
        });

      // Return true to indicate we will send a response asynchronously
      return true;
    }
  }
);

// Generate AI response using OpenAI API
async function generateAIResponse(
  context: CommentContext
): Promise<AIResponse> {
  try {
    // Get API key from storage
    const result = await chrome.storage.sync.get(['openaiApiKey']);
    const apiKey = result.openaiApiKey;

    if (!apiKey) {
      throw new Error(
        'OpenAI API key not found. Please set it in the extension options.'
      );
    }

    const prompt = createPrompt(context);

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content:
              'You are a LinkedIn engagement expert. Generate three different types of comment replies: one that agrees and adds value, one that challenges respectfully, and one that asks an engaging question. Write responses that sound natural and conversational, like a real person would write. Use simple, clear language (10th grade reading level) while keeping technical accuracy. Avoid corporate jargon, buzzwords, or overly formal language. Make responses feel authentic and human.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        max_tokens: 500,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      throw new Error(
        `OpenAI API error: ${response.status} ${response.statusText}`
      );
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;

    if (!content) {
      throw new Error('No response generated from OpenAI');
    }

    // Parse the response into three suggestions
    return parseAIResponse(content);
  } catch (error) {
    console.error('Error in generateAIResponse:', error);
    throw error;
  }
}

// Create prompt for OpenAI
function createPrompt(context: CommentContext): string {
  return `
LinkedIn Post:
"${context.postText}"

Comment to Reply To:
"${context.commentText}"

Please generate three different types of replies based on the comment about the Linkedin Post. Assume you are the Linkedin Post author. Use a the same tone and style as the Linkedin Post. 10th grade reading level.

1. AGREE_ADD_VALUE: A response that agrees with the comment and adds additional value or insight, without being overly excited or enthusiastic.
2. CHALLENGE: A response that offers a different perspective or challenges the comment, without being overly aggressive or confrontational.
3. ENGAGE_QUESTION: A response acknowledging the comment and then asks an engaging question to continue the conversation.

Format your response as:
AGREE_ADD_VALUE: [your response here]
CHALLENGE: [your response here]
ENGAGE_QUESTION: [your response here]

Keep each response concise (1-2 sentences), conversational, and natural. Write like a real person having a genuine conversation, not like a corporate bot. Use everyday language that anyone can understand.
`;
}

// Parse AI response into structured format
function parseAIResponse(content: string): AIResponse {
  const lines = content.split('\n');
  let agreeAddValue = '';
  let challenge = '';
  let engageQuestion = '';

  for (const line of lines) {
    if (line.startsWith('AGREE_ADD_VALUE:')) {
      agreeAddValue = line.replace('AGREE_ADD_VALUE:', '').trim();
    } else if (line.startsWith('CHALLENGE:')) {
      challenge = line.replace('CHALLENGE:', '').trim();
    } else if (line.startsWith('ENGAGE_QUESTION:')) {
      engageQuestion = line.replace('ENGAGE_QUESTION:', '').trim();
    }
  }

  // Fallback responses if parsing fails
  if (!agreeAddValue || !challenge || !engageQuestion) {
    return {
      agreeAddValue:
        agreeAddValue ||
        'Thanks for sharing your thoughts! I appreciate your perspective on this.',
      challenge:
        challenge ||
        "That's an interesting point. Have you considered the alternative approach of...?",
      engageQuestion:
        engageQuestion ||
        'What has been your experience with this in practice?',
    };
  }

  return { agreeAddValue, challenge, engageQuestion };
}
