import {
  ExtensionMessage,
  GenerateReplyMessage,
  AIResponse,
  CommentContext,
} from '@/types';

// Extension state
let isExtensionActive = false;
let currentPostId: string | null = null;

// Expose extension state globally for debugging
const linkedinReplierDebug = {
  isActive: () => isExtensionActive,
  currentPostId: () => currentPostId,
  activate: () => activateExtension(),
  injectButtons: () => injectReplyButtons(),
  findPost: () => findCurrentPost(),
  findComments: () => findAllElements(SELECTORS.commentContainer),
  refreshButtons: () => {
    console.log('Manual button refresh triggered');
    injectReplyButtons();
  },
  getCommentCount: () => {
    const containers = new Set<Element>();
    const containers1 = findAllElements(SELECTORS.commentContainer);
    containers1.forEach((container) => containers.add(container));
    const containers2 = document.querySelectorAll(
      '.comments-comment-item__main-content, .comments-comment-item, [data-urn*="comment"]'
    );
    containers2.forEach((container) => containers.add(container));
    return containers.size;
  },
  getButtonCount: () => {
    return document.querySelectorAll('.linkedin-replier-btn').length;
  },
};
Object.assign(window, { linkedinReplierDebug });

// LinkedIn DOM selectors - multiple fallbacks for robustness
const SELECTORS = {
  post: [
    '[data-urn*="activity"]',
    '.feed-shared-update-v2',
    '.feed-shared-update',
    '[data-id*="activity"]',
  ],
  comment: [
    '[data-urn*="comment"]',
    '.comments-comment-item',
    '.comment-item',
    '.comments-comment-item__main-content',
  ],
  replyButton: [
    'button[aria-label*="Reply"]',
    'button[aria-label*="reply"]',
    'button[data-control-name*="reply"]',
  ],
  replyBox: [
    '[data-placeholder*="reply"]',
    '[placeholder*="reply"]',
    'textarea[placeholder*="reply"]',
  ],
  commentText: [
    '.comments-comment-item__main-content',
    '.feed-shared-text',
    '.comments-comment-item-content',
    '.comment-text',
    // Additional selectors for LinkedIn comment text
    '.feed-shared-text__text-view',
    '.comments-comment-item__text',
    '.comment-body',
    '.comment-content-body',
    'span[dir="ltr"]',
    '.break-words',
  ],
  postText: [
    '.feed-shared-text',
    '.feed-shared-update-v2__description',
    '.feed-shared-text__text-view',
  ],
  commentContainer: [
    '.comments-comment-item__main-content',
    '.comments-comment-item',
    '.comment-item',
    '[data-urn*="comment"]',
    // Additional selectors for better coverage
    '.comments-comment-item-content',
    '.comments-comment-item__content',
    '.comment-content',
    '[data-test-id*="comment"]',
    '.feed-shared-comment',
  ],
};

// Helper function to find element using fallback selectors
function findElement(selectors: string[]): Element | null {
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) {
      console.log(`Found element with selector: ${selector}`);
      return element;
    }
  }
  console.log('No element found with any selector');
  return null;
}

function findElementWithinContainer(
  container: Element,
  selectors: string[]
): Element | null {
  for (const selector of selectors) {
    const element = container.querySelector(selector);
    if (element) {
      console.log(`Found element within container with selector: ${selector}`);
      return element;
    }
  }
  console.log('No element found within container with any selector');
  return null;
}

// Helper function to find all elements using fallback selectors
function findAllElements(selectors: string[]): NodeListOf<Element> {
  for (const selector of selectors) {
    const elements = document.querySelectorAll(selector);
    if (elements.length > 0) {
      console.log(
        `Found ${elements.length} elements with selector: ${selector}`
      );
      return elements;
    }
  }
  console.log('No elements found with any selector');
  return document.querySelectorAll(''); // Return empty NodeList
}

// Initialize content script
function init() {
  console.log('LinkedIn Comment Replier content script loaded');

  // Listen for messages from background script
  chrome.runtime.onMessage.addListener(
    (message: ExtensionMessage, _sender, sendResponse) => {
      if (message.type === 'ACTIVATE_EXTENSION') {
        activateExtension();
        sendResponse({ success: true });
      } else if (message.type === 'CHECK_STATUS') {
        sendResponse({ isActive: isExtensionActive });
      }
    }
  );

  // Set up MutationObserver to watch for dynamically loaded comments
  setupCommentObserver();
}

// Set up observer to watch for new comments being added
function setupCommentObserver() {
  let reinjectTimeout: NodeJS.Timeout | null = null;

  const observer = new MutationObserver((mutations) => {
    if (!isExtensionActive) return;

    let shouldReinject = false;
    mutations.forEach((mutation) => {
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const element = node as Element;

            // Check if new comment containers were added
            if (
              element.matches &&
              (element.matches('.comments-comment-item__main-content') ||
                element.matches('.comments-comment-item') ||
                element.matches('[data-urn*="comment"]') ||
                element.querySelector('.comments-comment-item__main-content') ||
                element.querySelector('button[aria-label*="Reply"]'))
            ) {
              shouldReinject = true;
            }

            // Also check for any elements that might contain comments
            if (
              element.querySelector &&
              (element.querySelector('.comments-comment-item__main-content') ||
                element.querySelector('button[aria-label*="Reply"]'))
            ) {
              shouldReinject = true;
            }
          }
        });
      }

      // Also watch for attribute changes (like when comments are loaded)
      if (mutation.type === 'attributes') {
        const target = mutation.target as Element;
        if (
          target.classList.contains('comments-comment-item__main-content') ||
          target.classList.contains('comments-comment-item')
        ) {
          shouldReinject = true;
        }
      }
    });

    if (shouldReinject) {
      console.log('New comments detected, scheduling button reinjection...');

      // Debounce the reinjection to avoid too many calls
      if (reinjectTimeout) {
        clearTimeout(reinjectTimeout);
      }

      reinjectTimeout = setTimeout(() => {
        console.log('Reinjecting buttons after DOM changes...');
        injectReplyButtons();
        reinjectTimeout = null;
      }, 1000); // Increased delay to ensure DOM is fully ready
    }
  });

  // Start observing with more comprehensive options
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'data-urn'],
  });

  console.log('Enhanced comment observer set up');
}

// Activate extension for current post
function activateExtension() {
  if (isExtensionActive) {
    console.log('Extension already active');
    return;
  }

  console.log('Activating LinkedIn Comment Replier');
  isExtensionActive = true;

  // Find current post
  const post = findCurrentPost();
  console.log('Current post found:', post ? 'Yes' : 'No');

  if (post) {
    currentPostId = generatePostId(post);
    console.log('Post ID:', currentPostId);
    injectReplyButtons();
  } else {
    console.log('No post found - extension activated but no buttons injected');
  }
}

// Find the current LinkedIn post
function findCurrentPost(): Element | null {
  const posts = findAllElements(SELECTORS.post);

  // Find the post that's most visible in viewport
  let bestPost: Element | null = null;
  let maxVisibleArea = 0;

  posts.forEach((post) => {
    const rect = post.getBoundingClientRect();
    const visibleArea =
      Math.max(
        0,
        Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0)
      ) *
      Math.max(
        0,
        Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0)
      );

    if (visibleArea > maxVisibleArea) {
      maxVisibleArea = visibleArea;
      bestPost = post;
    }
  });

  return bestPost;
}

// Generate unique post ID
function generatePostId(post: Element): string {
  const dataUrn = post.getAttribute('data-urn');
  return dataUrn ? dataUrn.split(':').pop() || 'unknown' : 'unknown';
}

// Inject reply buttons under comments
function injectReplyButtons() {
  console.log('Injecting reply buttons...');

  // Use multiple strategies to find ALL comment containers
  const commentContainers = new Set<Element>();

  // Strategy 1: Use our existing selectors
  console.log('Strategy 1: Using SELECTORS.commentContainer');
  const containers1 = findAllElements(SELECTORS.commentContainer);
  console.log(`Found ${containers1.length} containers with main selectors`);
  containers1.forEach((container) => commentContainers.add(container));

  // Strategy 2: Find all elements with comment-related classes
  console.log('Strategy 2: Using comprehensive comment selectors');
  const containers2 = document.querySelectorAll(
    '.comments-comment-item__main-content, .comments-comment-item, [data-urn*="comment"], .comments-comment-item-content, .comments-comment-item__content, .comment-content, [data-test-id*="comment"], .feed-shared-comment'
  );
  console.log(
    `Found ${containers2.length} containers with comprehensive selectors`
  );
  containers2.forEach((container) => commentContainers.add(container));

  // Strategy 3: Find elements that contain reply buttons (they must be comments)
  console.log('Strategy 3: Finding containers via existing reply buttons');
  const replyButtons = document.querySelectorAll(
    'button[aria-label*="Reply"], button[aria-label*="reply"], button[data-control-name*="reply"]'
  );
  console.log(`Found ${replyButtons.length} existing reply buttons`);
  replyButtons.forEach((button) => {
    // Find the comment container by traversing up the DOM
    let parent = button.parentElement;
    while (parent && !commentContainers.has(parent)) {
      if (
        parent.classList.contains('comments-comment-item__main-content') ||
        parent.classList.contains('comments-comment-item') ||
        parent.classList.contains('comments-comment-item-content') ||
        parent.classList.contains('comments-comment-item__content') ||
        parent.classList.contains('comment-content') ||
        parent.classList.contains('comment-item') ||
        parent.getAttribute('data-urn')?.includes('comment') ||
        parent.getAttribute('data-test-id')?.includes('comment')
      ) {
        commentContainers.add(parent);
        break;
      }
      parent = parent.parentElement;
    }
  });

  // Strategy 4: Look for any element with comment-related attributes
  console.log('Strategy 4: Finding containers via comment attributes');
  const attrContainers = document.querySelectorAll(
    '[data-urn*="comment"], [data-test-id*="comment"], [id*="comment"]'
  );
  console.log(
    `Found ${attrContainers.length} containers with comment attributes`
  );
  attrContainers.forEach((container) => commentContainers.add(container));

  const containersArray = Array.from(commentContainers);
  console.log(
    `Total unique comment containers found: ${containersArray.length}`
  );

  // Debug: Log details about each container
  containersArray.forEach((container, index) => {
    console.log(`Container ${index}:`, {
      className: container.className,
      dataUrn: container.getAttribute('data-urn'),
      dataTestId: container.getAttribute('data-test-id'),
      tagName: container.tagName,
      hasReplyButton: !!container.querySelector(
        'button[aria-label*="Reply"], button[aria-label*="reply"]'
      ),
      hasOurButton: !!container.querySelector('.linkedin-replier-btn'),
    });
  });

  let buttonsInjected = 0;
  containersArray.forEach((container, index) => {
    // Check if button already exists
    if (container.querySelector('.linkedin-replier-btn')) {
      console.log(`Button already exists for comment ${index}`);
      return;
    }

    // Additional check: make sure this container actually looks like a comment
    // First check if the container itself contains comment text
    const commentTextElement = findElementWithinContainer(
      container,
      SELECTORS.commentText
    );
    let commentText = '';

    if (commentTextElement) {
      commentText = commentTextElement.textContent?.trim() || '';
    } else {
      // If no child element found, check if the container itself has text content
      commentText = container.textContent?.trim() || '';
    }

    if (!commentText || commentText.length < 3) {
      console.log(
        `Skipping container ${index} - comment text too short or empty: "${commentText}"`
      );
      console.log(
        `Container ${index} HTML:`,
        container.outerHTML.substring(0, 200) + '...'
      );
      return;
    }

    console.log(
      `Container ${index} has valid comment text: "${commentText.substring(0, 50)}..."`
    );

    console.log(`Creating button for comment ${index}`);
    const replyButton = createReplyButton(container);
    container.appendChild(replyButton);
    buttonsInjected++;
  });

  console.log(
    `Reply button injection complete. ${buttonsInjected} new buttons added.`
  );
}

// Create reply button element
function createReplyButton(commentContainer: Element): HTMLElement {
  const button = document.createElement('button');
  button.className = 'linkedin-replier-btn';
  button.textContent = 'Generate Reply';
  button.style.cssText = `
    background: #0077b5;
    color: white;
    border: none;
    border-radius: 4px;
    padding: 6px 12px;
    font-size: 12px;
    cursor: pointer;
    margin-top: 8px;
    margin-left: 8px;
    transition: background-color 0.2s;
  `;

  button.addEventListener('mouseenter', () => {
    button.style.backgroundColor = '#005885';
  });

  button.addEventListener('mouseleave', () => {
    button.style.backgroundColor = '#0077b5';
  });

  button.addEventListener('click', () => {
    handleReplyButtonClick(commentContainer);
  });

  return button;
}

// Handle reply button click
async function handleReplyButtonClick(commentContainer: Element) {
  try {
    const context = extractCommentContext(commentContainer);

    if (!context) {
      console.error('Could not extract comment context');
      return;
    }

    // Show loading state
    const button = commentContainer.querySelector(
      '.linkedin-replier-btn'
    ) as HTMLButtonElement;
    if (button) {
      button.textContent = 'Generating...';
      button.disabled = true;
    }

    // Send message to background script
    const message: GenerateReplyMessage = {
      type: 'GENERATE_REPLY',
      payload: context,
    };

    chrome.runtime.sendMessage(message, (response) => {
      if (response.success) {
        showSuggestionsModal(response.data, commentContainer);
      } else {
        showErrorModal(response.error);
      }

      // Reset button
      if (button) {
        button.textContent = 'Generate Reply';
        button.disabled = false;
      }
    });
  } catch (error) {
    console.error('Error handling reply button click:', error);
    showErrorModal('An unexpected error occurred');
  }
}

// Extract comment context for AI
function extractCommentContext(
  commentContainer: Element
): CommentContext | null {
  try {
    // Get post text
    const post = findCurrentPost();
    const postTextElement = post ? findElement(SELECTORS.postText) : null;
    const postText = postTextElement?.textContent?.trim() || '';

    // Get comment text - search within the specific comment container
    const commentTextElement = findElementWithinContainer(
      commentContainer,
      SELECTORS.commentText
    );
    const commentText = commentTextElement?.textContent?.trim() || '';

    if (!postText || !commentText) {
      return null;
    }

    return {
      postText,
      commentText,
      postId: currentPostId || undefined,
      commentId: generateCommentId(commentContainer),
    };
  } catch (error) {
    console.error('Error extracting comment context:', error);
    return null;
  }
}

// Generate unique comment ID
function generateCommentId(commentContainer: Element): string {
  const dataUrn = commentContainer.getAttribute('data-urn');
  return dataUrn ? dataUrn.split(':').pop() || 'unknown' : 'unknown';
}

// Show suggestions modal
function showSuggestionsModal(
  suggestions: AIResponse,
  commentContainer: Element
) {
  const modal = createSuggestionsModal(suggestions, commentContainer);
  document.body.appendChild(modal);
}

// Create suggestions modal
function createSuggestionsModal(
  suggestions: AIResponse,
  commentContainer: Element
): HTMLElement {
  const modal = document.createElement('div');
  modal.className = 'linkedin-replier-modal';
  modal.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 10000;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  `;

  const modalContent = document.createElement('div');
  modalContent.style.cssText = `
    background: white;
    border-radius: 8px;
    padding: 24px;
    max-width: 400px;
    width: 90%;
    max-height: 80vh;
    overflow-y: auto;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  `;

  modalContent.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
      <h2 style="margin: 0; color: #333; font-size: 18px;">AI-Generated Replies</h2>
      <button class="close-modal" style="background: none; border: none; font-size: 20px; cursor: pointer; color: #666;">&times;</button>
    </div>
    
    <div class="suggestion-card" style="margin-bottom: 16px; padding: 16px; border: 1px solid #e1e5e9; border-radius: 6px;">
      <h3 style="margin: 0 0 8px 0; color: #0077b5; font-size: 14px;">Agree & Add Value</h3>
      <p style="margin: 0 0 12px 0; color: #333; line-height: 1.4;">${suggestions.agreeAddValue}</p>
      <button class="copy-btn" data-text="${escapeHtml(suggestions.agreeAddValue)}" style="background: #0077b5; color: white; border: none; border-radius: 4px; padding: 6px 12px; font-size: 12px; cursor: pointer;">📋 Copy</button>
    </div>
    
    <div class="suggestion-card" style="margin-bottom: 16px; padding: 16px; border: 1px solid #e1e5e9; border-radius: 6px;">
      <h3 style="margin: 0 0 8px 0; color: #0077b5; font-size: 14px;">Challenge Respectfully</h3>
      <p style="margin: 0 0 12px 0; color: #333; line-height: 1.4;">${suggestions.challenge}</p>
      <button class="copy-btn" data-text="${escapeHtml(suggestions.challenge)}" style="background: #0077b5; color: white; border: none; border-radius: 4px; padding: 6px 12px; font-size: 12px; cursor: pointer;">📋 Copy</button>
    </div>
    
    <div class="suggestion-card" style="margin-bottom: 20px; padding: 16px; border: 1px solid #e1e5e9; border-radius: 6px;">
      <h3 style="margin: 0 0 8px 0; color: #0077b5; font-size: 14px;">Engage with Question</h3>
      <p style="margin: 0 0 12px 0; color: #333; line-height: 1.4;">${suggestions.engageQuestion}</p>
      <button class="copy-btn" data-text="${escapeHtml(suggestions.engageQuestion)}" style="background: #0077b5; color: white; border: none; border-radius: 4px; padding: 6px 12px; font-size: 12px; cursor: pointer;">📋 Copy</button>
    </div>
    
    <div style="display: flex; gap: 8px; justify-content: flex-end;">
      <button class="regenerate-btn" style="background: #f3f2ef; color: #333; border: 1px solid #d0d0d0; border-radius: 4px; padding: 8px 16px; font-size: 12px; cursor: pointer;">Regenerate</button>
      <button class="close-modal" style="background: #f3f2ef; color: #333; border: 1px solid #d0d0d0; border-radius: 4px; padding: 8px 16px; font-size: 12px; cursor: pointer;">Close</button>
    </div>
  `;

  modal.appendChild(modalContent);

  // Add event listeners
  modal.addEventListener('click', (e) => {
    if (
      e.target === modal ||
      (e.target as HTMLElement).classList.contains('close-modal')
    ) {
      document.body.removeChild(modal);
    }
  });

  // Handle copy buttons
  modalContent.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = (btn as HTMLElement).getAttribute('data-text');
      if (text) {
        try {
          await navigator.clipboard.writeText(text);
          console.log(
            'Text copied to clipboard:',
            text.substring(0, 50) + '...'
          );

          // Show success feedback
          const originalText = btn.textContent;
          btn.textContent = '✅ Copied!';
          (btn as HTMLElement).style.background = '#28a745';

          setTimeout(() => {
            btn.textContent = originalText;
            (btn as HTMLElement).style.background = '#0077b5';
          }, 2000);
        } catch (error) {
          console.error('Failed to copy to clipboard:', error);

          // Fallback: show text in alert for manual copy
          alert('Copy this text manually:\n\n' + text);
        }
      }
    });
  });

  // Handle regenerate button
  modalContent
    .querySelector('.regenerate-btn')
    ?.addEventListener('click', () => {
      document.body.removeChild(modal);
      handleReplyButtonClick(commentContainer);
    });

  return modal;
}

// Show error modal
function showErrorModal(error: string) {
  const modal = document.createElement('div');
  modal.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 10000;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  `;

  const modalContent = document.createElement('div');
  modalContent.style.cssText = `
    background: white;
    border-radius: 8px;
    padding: 24px;
    max-width: 400px;
    width: 90%;
    text-align: center;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  `;

  modalContent.innerHTML = `
    <h2 style="margin: 0 0 16px 0; color: #d32f2f;">Error</h2>
    <p style="margin: 0 0 20px 0; color: #333;">${error}</p>
    <button class="close-modal" style="background: #0077b5; color: white; border: none; border-radius: 4px; padding: 8px 16px; font-size: 12px; cursor: pointer;">Close</button>
  `;

  modal.appendChild(modalContent);
  document.body.appendChild(modal);

  modal.addEventListener('click', (e) => {
    if (
      e.target === modal ||
      (e.target as HTMLElement).classList.contains('close-modal')
    ) {
      document.body.removeChild(modal);
    }
  });
}

// Escape HTML for safe insertion
function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
