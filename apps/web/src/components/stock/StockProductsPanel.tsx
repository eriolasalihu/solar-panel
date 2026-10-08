import { useNavigate } from 'react-router-dom';
import { useStockProducts } from '@/api/queries';
import { STOCK_LOAD_ERRORS } from '@/config';
import { stockProductHeaders } from '@/config/tableHeaders';
import { stockProductPath } from '@/routes/paths';
import { Panel } from '@/components/common';
import ProductsEmptyState from './ProductsEmptyState';
import StockTable from './StockTable';

/** Every product's figures; a row opens the product. */
const StockProductsPanel = () => {
  const { data = [], isLoading, isError } = useStockProducts();
  const navigate = useNavigate();

  return (
    <Panel
      title='Të gjitha produktet'
      description='Shtypni një produkt për ta hapur.'
    >
      <StockTable
        headers={stockProductHeaders}
        data={data}
        getRowKey={(p) => p.id}
        loading={isLoading}
        minWidth={900}
        emptyText={STOCK_LOAD_ERRORS.products}
        empty={!isError && <ProductsEmptyState />}
        onRowClick={(p) => void navigate(stockProductPath(p.id))}
        rowLabel={(p) => `Hap ${p.name}`}
      />
    </Panel>
  );
};

export default StockProductsPanel;
