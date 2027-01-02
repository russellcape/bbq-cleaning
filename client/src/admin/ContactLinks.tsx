export const PhoneLink = ({ phone }: { phone: string }) => (
  <a href={`tel:+1${phone.replaceAll('-', '')}`}>{phone}</a>
);

export const EmailLink = ({ email }: { email: string }) => (
  <a href={`mailto:${encodeURIComponent(email).replace('%40', '@')}`}>{email}</a>
);
