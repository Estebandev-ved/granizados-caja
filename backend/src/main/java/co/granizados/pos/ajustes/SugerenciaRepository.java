package co.granizados.pos.ajustes;

import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SugerenciaRepository extends JpaRepository<Sugerencia, Long> {

    List<Sugerencia> findTop30ByOrderByCreadaEnDescIdDesc();

    long countByCreadaEnGreaterThanEqual(Instant desde);
}
