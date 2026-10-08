// In-app notifications written by nestjs-api (stock requests, low stock,
// received shipments). `link` is a frontend path, e.g. '/stock?tab=requests'.

export interface INotification {
  id: number;
  /** e.g. 'STOCK_REQUEST_NEW'. */
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface INotificationList {
  /** The latest 30, newest first. */
  items: INotification[];
  unreadCount: number;
}
