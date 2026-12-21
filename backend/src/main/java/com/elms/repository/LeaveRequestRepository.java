package com.elms.repository;
import com.elms.model.LeaveRequest;import org.springframework.data.jpa.repository.JpaRepository;import java.util.List;
public interface LeaveRequestRepository extends JpaRepository<LeaveRequest,Long>{List<LeaveRequest> findByEmailIgnoreCase(String email);List<LeaveRequest> findByTeamNameIgnoreCase(String teamName);}
