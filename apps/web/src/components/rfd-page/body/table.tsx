import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHeader, TableRow } from '#/components/ui/table';
import { Content, RenderInline, type Cell, type TableBlock } from '@oxide/react-asciidoc';

export const AdocTable = ({ node }: { node: TableBlock }) => {
  return (
    <Table>
      {node.caption && <TableCaption>{node.caption}</TableCaption>}
      {node.hasHeader && (
        <TableHeader className="bg-muted font-medium">
          {node.headRows.map((cells, rowIdx) => (
            <AdocTableRow
              cells={cells}
              key={rowIdx}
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

const AdocTableRow = ({ cells }: { cells: Cell[] }) => {
  return (
    <TableRow>
      {cells.map((cell, idx) => (
        <TableCell
          key={idx}
          title={cell.title}
          width={cell.width}
        >
          <Content blocks={cell.blocks} />
          {cell.contentInlines &&
            cell.contentInlines.map((inlines, inlineIdx) => (
              <RenderInline
                nodes={inlines}
                key={inlineIdx}
              />
            ))}
        </TableCell>
      ))}
    </TableRow>
  );
};
