// Tests the comments in the rating pop-up: loading, posting (optionally
// anonymously), liking and disliking, and editing and deleting your own.
import { Platform, Text, TextInput } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { applyCommentVote, commentAuthor, RatingComments } from '@/components/rating-comments';
import { deleteComment, fetchComments, postComment, setCommentVote, updateComment } from '@/services/campus-api';
import type { RatingComment } from '@/types';

jest.mock('@/services/campus-api', () => ({
  fetchComments: jest.fn(),
  postComment: jest.fn(),
  updateComment: jest.fn(),
  deleteComment: jest.fn(),
  setCommentVote: jest.fn(),
}));

const mockFetch = fetchComments as jest.MockedFunction<typeof fetchComments>;
const mockPost = postComment as jest.MockedFunction<typeof postComment>;
const mockUpdate = updateComment as jest.MockedFunction<typeof updateComment>;
const mockDelete = deleteComment as jest.MockedFunction<typeof deleteComment>;
const mockVote = setCommentVote as jest.MockedFunction<typeof setCommentVote>;

const comment = (fields: Partial<RatingComment>): RatingComment => ({
  id: 1,
  ratingId: 5,
  userId: 2,
  body: 'So quiet tonight',
  isAnonymous: false,
  createdAt: new Date().toISOString(),
  editedAt: null,
  numUpvotes: 0,
  numDownvotes: 0,
  authorName: 'Noah D.',
  isMine: false,
  myVote: 0,
  ...fields,
});

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach((renderer) => renderer.unmount()));
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

async function render(props: Partial<Parameters<typeof RatingComments>[0]> = {}) {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(<RatingComments ratingId={5} canComment {...props} />);
  });
  mounted.push(renderer);
  return renderer;
}

const byLabel = (renderer: ReactTestRenderer, label: string) =>
  renderer.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function');
const press = async (renderer: ReactTestRenderer, label: string) => {
  await act(async () => {
    await byLabel(renderer, label).props.onPress();
  });
};
const texts = (renderer: ReactTestRenderer) =>
  renderer.root.findAllByType(Text).map((node) => [node.props.children].flat().join(''));

describe('comment helpers', () => {
  it('names the author, or says it is yours', () => {
    expect(commentAuthor(comment({}))).toBe('Noah D.');
    expect(commentAuthor(comment({ authorName: null, isAnonymous: true }))).toBe('Anonymous');
    expect(commentAuthor(comment({ isMine: true }))).toBe('You');
    expect(commentAuthor(comment({ isMine: true, isAnonymous: true }))).toBe('You (anonymous)');
  });

  it('likes, switches to dislike, and removes a vote', () => {
    const liked = applyCommentVote(comment({ numUpvotes: 2 }), 1);
    expect(liked).toMatchObject({ myVote: 1, numUpvotes: 3, numDownvotes: 0 });
    const disliked = applyCommentVote(liked, -1);
    expect(disliked).toMatchObject({ myVote: -1, numUpvotes: 2, numDownvotes: 1 });
    expect(applyCommentVote(disliked, -1)).toMatchObject({ myVote: 0, numUpvotes: 2, numDownvotes: 0 });
  });
});

describe('RatingComments', () => {
  it('shows the comments with their authors', async () => {
    mockFetch.mockResolvedValue([comment({}), comment({ id: 2, body: 'Mine', isMine: true })]);
    const renderer = await render();

    expect(mockFetch).toHaveBeenCalledWith(5);
    expect(texts(renderer)).toEqual(expect.arrayContaining(['Comments (2)', 'Noah D.', 'So quiet tonight', 'You']));
  });

  it('says so when there are no comments yet', async () => {
    mockFetch.mockResolvedValue([]);
    const renderer = await render();
    expect(texts(renderer)).toContain('No comments yet. Be the first to reply.');
  });

  it('posts a comment, anonymously when chosen, and reports the new count', async () => {
    mockFetch.mockResolvedValue([]);
    mockPost.mockResolvedValue(comment({ id: 9, body: 'Great tip', isMine: true, isAnonymous: true }));
    const onCountChange = jest.fn();
    const renderer = await render({ onCountChange });

    act(() => renderer.root.findByProps({ accessibilityLabel: 'Add a comment' }).props.onChangeText('Great tip'));
    await press(renderer, 'Post anonymously');
    await press(renderer, 'Post comment');

    expect(mockPost).toHaveBeenCalledWith(5, 'Great tip', true);
    expect(onCountChange).toHaveBeenCalledWith(1);
    expect(texts(renderer)).toContain('You (anonymous)');
    expect(renderer.root.findByProps({ accessibilityLabel: 'Add a comment' }).props.value).toBe('');
  });

  it('hides the comment box when nobody is logged in', async () => {
    mockFetch.mockResolvedValue([comment({})]);
    const renderer = await render({ canComment: false });
    expect(renderer.root.findAllByType(TextInput)).toHaveLength(0);
  });

  it('likes a comment and keeps the server copy', async () => {
    mockFetch.mockResolvedValue([comment({})]);
    mockVote.mockResolvedValue(comment({ numUpvotes: 4, myVote: 1 }));
    const renderer = await render();

    await press(renderer, 'Like the comment by Noah D., 0 likes');

    expect(mockVote).toHaveBeenCalledWith(1, 1);
    expect(byLabel(renderer, 'Remove your like from the comment by Noah D., 4 likes')).toBeTruthy();
  });

  it('only shows Edit and Delete on your own comments', async () => {
    mockFetch.mockResolvedValue([comment({}), comment({ id: 2, body: 'Mine', isMine: true })]);
    const renderer = await render();

    const actionsIn = (testID: string) =>
      renderer.root
        .findByProps({ testID })
        .findAll((node) => ['Edit your comment', 'Delete your comment'].includes(node.props.accessibilityLabel));
    expect(actionsIn('comment-1')).toHaveLength(0);
    expect(actionsIn('comment-2').length).toBeGreaterThan(0);
  });

  it('edits your comment', async () => {
    mockFetch.mockResolvedValue([comment({ id: 2, body: 'Typo', isMine: true })]);
    mockUpdate.mockResolvedValue(comment({ id: 2, body: 'Fixed', isMine: true, editedAt: new Date().toISOString() }));
    const renderer = await render();

    await press(renderer, 'Edit your comment');
    act(() =>
      renderer.root
        .find((node) => node.props.accessibilityLabel === 'Edit your comment' && node.props.onChangeText)
        .props.onChangeText('Fixed'),
    );
    await press(renderer, 'Save');

    expect(mockUpdate).toHaveBeenCalledWith(2, { body: 'Fixed' });
    expect(texts(renderer)).toEqual(expect.arrayContaining(['Fixed', expect.stringMatching(/Edited$/)]));
  });

  it('deletes your comment after you confirm', async () => {
    const originalOS = Platform.OS;
    Platform.OS = 'web';
    const confirm = jest.fn(() => true);
    (globalThis as { confirm?: () => boolean }).confirm = confirm;
    mockFetch.mockResolvedValue([comment({ id: 2, body: 'Bye', isMine: true })]);
    mockDelete.mockResolvedValue(undefined);
    const onCountChange = jest.fn();
    const renderer = await render({ onCountChange });

    await press(renderer, 'Delete your comment');

    expect(confirm).toHaveBeenCalled();
    expect(mockDelete).toHaveBeenCalledWith(2);
    expect(onCountChange).toHaveBeenCalledWith(0);
    expect(texts(renderer)).not.toContain('Bye');
    Platform.OS = originalOS;
  });

  it('says so when comments cannot be loaded', async () => {
    mockFetch.mockRejectedValue(new Error('offline'));
    const renderer = await render();
    expect(texts(renderer)).toContain("Comments can't be loaded right now.");
  });
});
