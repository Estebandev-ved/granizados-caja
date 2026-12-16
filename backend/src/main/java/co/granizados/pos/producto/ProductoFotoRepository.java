package co.granizados.pos.producto;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductoFotoRepository extends JpaRepository<ProductoFoto, Long> {

    Optional<ProductoFoto> findByProductoId(Long productoId);
}
