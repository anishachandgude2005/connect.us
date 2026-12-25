import { ArrowUpRightIcon } from '../../components/Icons';

/** The item's name, linking to its product page when the request has one. */
export default function ProductName({ purchase, className }) {
  if (!purchase.product_url) return <div className={className}>{purchase.item_name}</div>;
  return (
    <a
      href={purchase.product_url}
      target="_blank"
      rel="noopener noreferrer"
      className={`${className} cell-link`}
      aria-label={`${purchase.item_name} (product page, opens in a new tab)`}
    >
      {purchase.item_name} <ArrowUpRightIcon size={13} />
    </a>
  );
}
