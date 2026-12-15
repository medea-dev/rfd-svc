/** The author of an RFD revision, from `:authors:` or the author line. */
export type RfdAuthor = {
  /** The author's name. */
  name: string;
  /** The author's email address, if known. */
  email?: string;
};

/** An RFD revision, with its raw content. */
export type RfdWithRaw = {
  /** The RFD's unique ID. */
  id: string;
  /** The RFD's number, e.g. `42`. */
  rfdNumber: number;
  /** If known, the discussion thread URL. */
  discussion?: string;
  /** The RFD's title, if known. */
  title?: string;
  /** The RFD's state, if known. */
  state?: string;
  /** The RFD's authors, if known. */
  authors?: RfdAuthor[];
  /** The RFD's labels, if known. */
  labels?: string[];
  /** The RFD's raw content, if known. */
  content?: string;
  /** The RFD's blob SHA, if known. */
  sha?: string;
  /** The RFD's commit SHA, if known. */
  commit?: string;
  /** The RFD's commit timestamp, if known. */
  committedAt?: string;
  /** The RFD's creation timestamp. */
  createdAt: string;
};

/** An RFD revision, without its raw content. */
export type RfdWithoutContent = Omit<RfdWithRaw, 'content'>;
