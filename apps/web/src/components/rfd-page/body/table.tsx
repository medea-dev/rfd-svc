import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table';
import { Content, RenderInline, type Cell, type TableBlock } from '@oxide/react-asciidoc';

export const AdocTable = ({ node }: { node: TableBlock }) => {
  // Styled by shadcn, not prose: both setting padding/alignment on cells fight.
  return (
    <Table className="not-prose my-8">
      {node.caption && <TableCaption>{node.caption}</TableCaption>}
      {node.hasHeader && (
        <TableHeader className="bg-muted font-medium">
          {node.headRows.map((cells, rowIdx) => (
            <AdocTableRow
              cells={cells}
              key={rowIdx}
              header
            />
          ))}
        </TableHeader>
      )}
      <TableBody>
        {node.bodyRows.map((cells, rowIdx) => (
          <AdocTableRow
            cells={cells}
            key={rowIdx}
          />
        ))}
      </TableBody>
      {node.hasFooter && (
        <TableFooter>
          {node.footRows.map((cells, rowIdx) => (
            <AdocTableRow
              cells={cells}
              key={rowIdx}
            />
          ))}
        </TableFooter>
      )}
    </Table>
  );
};

const AdocTableRow = ({ cells, header = false }: { cells: Cell[]; header?: boolean }) => {
  // shadcn's cells are `whitespace-nowrap` (fine for data grids); RFD tables are prose.
  const CellComponent = header ? TableHead : TableCell;
  return (
    <TableRow>
      {cells.map((cell, idx) => (
        <CellComponent
          key={idx}
          title={cell.title}
          width={cell.width}
          className="whitespace-normal"
        >
          <Content blocks={cell.blocks} />
          {cell.contentInlines &&
            cell.contentInlines.map((inlines, inlineIdx) => (
              <RenderInline
                nodes={inlines}
                key={inlineIdx}
              />
            ))}
        </CellComponent>
      ))}
    </TableRow>
  );
};
